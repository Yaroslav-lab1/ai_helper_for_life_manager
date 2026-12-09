import { useEffect, useRef, useState } from 'react'
import { ShieldCheck } from 'lucide-react';
import { api, streamAIChat } from '../lib/api'
import type { AIActionProposal, AIConsent, AIConversation, AIStatus, ChatMessage } from '../types'
import { GoalPlanner } from './GoalPlanner'
import { PrivacyPolicy } from './PrivacyPolicy'

export function ChatPanel({allowed=true,goalPlanning=allowed,counts=[],onChanged}:{onClose:()=>void;allowed?:boolean;goalPlanning?:boolean;counts?:number[];onChanged?:()=>void}) {
  const [tab,setTab]=useState('ws')
  const [insights,setInsights]=useState<string[]>([])
  const [locked,setLocked]=useState(false)
  const [messages,setMessages]=useState<ChatMessage[]>([])
  const [conversations,setConversations]=useState<AIConversation[]>([])
  const [conversationId,setConversationId]=useState<number|undefined>()
  const [status,setStatus]=useState<AIStatus|null>(null)
  const [consent,setConsent]=useState<AIConsent|null>(null)
  const [consentChecked,setConsentChecked]=useState(false)
  const [privacy,setPrivacy]=useState(false)
  const [text,setText]=useState('');const [sending,setSending]=useState(false);const [error,setError]=useState('')
  const endRef=useRef<HTMLDivElement>(null);const controllerRef=useRef<AbortController|null>(null)

  const refreshConversations=async()=>{const items=await api<AIConversation[]>('/ai/conversations');setConversations(items);return items}
  const openConversation=async(id:number)=>{setConversationId(id);setMessages(await api<ChatMessage[]>(`/ai/conversations/${id}/messages`));setError('')}
  useEffect(()=>{
    if(!allowed)return
    void api<AIStatus>('/ai/status').then(setStatus).catch(e=>setStatus({available:false,provider:'unknown',model:'не определена',message:e.message}))
    void api<AIConsent>('/settings/ai-consent').then(setConsent).catch(e=>setError(e.message))
    void refreshConversations().then(async items=>{if(items[0])await openConversation(items[0].id)}).catch(e=>setError(e.message))
  },[allowed])
  useEffect(()=>{if(messages.length)endRef.current?.scrollIntoView({behavior:'smooth'})},[messages])
  useEffect(()=>()=>controllerRef.current?.abort(),[])

  const newConversation=()=>{controllerRef.current?.abort();setConversationId(undefined);setMessages([]);setError('');setText('')}
  const clearConversation=async()=>{
    if(conversationId){await api(`/ai/conversations/${conversationId}`,{method:'DELETE'});await refreshConversations()}
    newConversation()
  }
  const stop=()=>{controllerRef.current?.abort();controllerRef.current=null;setSending(false)}

  const send=async(value=text,replaceFailed=false)=>{
    if(!allowed){setLocked(true);return}
    const message=value.trim();if(!status?.available||!message||sending||!consent||(consent.required&&!consent.active))return
    setText('');setSending(true);setError('')
    const baseMessages=replaceFailed&&messages.at(-1)?.role==='user'&&messages.at(-1)?.content===message?messages.slice(0,-1):messages
    const assistantIndex=baseMessages.length+1
    setMessages([...baseMessages,{role:'user',content:message},{role:'assistant',content:''}])
    const controller=new AbortController();controllerRef.current=controller
    try{
      await streamAIChat({message,conversation_id:conversationId},event=>{
        if(event.event==='meta'&&event.conversation_id){setConversationId(event.conversation_id);void refreshConversations()}
        if(event.event==='chunk'&&event.text)setMessages(prev=>prev.map((item,index)=>index===assistantIndex?{...item,content:item.content+event.text}:item))
        if(event.event==='done'){
          if(event.conversation_id)setConversationId(event.conversation_id)
          setMessages(prev=>prev.map((item,index)=>index===assistantIndex?{...item,id:event.message_id,content:event.text??item.content,proposals:event.proposals}:item))
        }
      },controller.signal)
      await refreshConversations()
      void api<AIStatus>('/ai/status').then(setStatus)
    }catch(err){
      if((err as Error).name!=='AbortError'){
        const messageText=err instanceof Error?err.message:'Не удалось ответить'
        setError(messageText)
        setMessages(prev=>prev.filter((item,index)=>index!==assistantIndex||item.content!==''))
      }
    }finally{if(controllerRef.current===controller)controllerRef.current=null;setSending(false)}
  }

  const retry=()=>{const last=[...messages].reverse().find(item=>item.role==='user');if(last)void send(last.content,true)}
  const updateProposal=async(proposal:AIActionProposal,action:'confirm'|'cancel')=>{
    try{
      const updated=action==='confirm'
        ?await api<AIActionProposal>(`/ai/action-proposals/${proposal.id}/confirm`,{method:'POST'})
        :await api<AIActionProposal>(`/ai/action-proposals/${proposal.id}`,{method:'PATCH',body:JSON.stringify({status:'cancelled'})})
      if(action==='confirm')onChanged?.()
      setMessages(prev=>prev.map(item=>({...item,proposals:item.proposals?.map(p=>p.id===updated.id?updated:p)})))
    }catch(err){setError(err instanceof Error?err.message:'Не удалось обработать предложение')}
  }
  const editProposal=(proposal:AIActionProposal)=>{
    const change=window.prompt('Что изменить в предложении?',proposal.description)
    if(change?.trim()){void updateProposal(proposal,'cancel');void send(`Измени предложение «${proposal.title}»: ${change.trim()}`)}
  }
  const acceptConsent=async()=>{
    if(!consentChecked||!consent)return
    setConsent(await api<AIConsent>('/settings/ai-consent',{method:'POST',body:JSON.stringify({accepted:true,policy_version:consent.policy_version})}))
    setConsentChecked(false)
  }

  const blocked=allowed&&(!status?.available||!consent||sending||(consent.required&&!consent.active))
  const selectTab=async(value:string)=>{
    if(value==='pd'){setTab('ws');if(!allowed){setLocked(true);return}if(!blocked)await send('Составь план дня');return}
    setTab(value)
    if(value==='ins'&&allowed){
      try{const items=await api<{title:string;body:string}[]>('/recommendations');setInsights(items.map(i=>i.title+' · '+i.body))}catch(e){setError((e as Error).message)}
    }
  }
  return <div className="ap"><div className="tabs">{[['ws','✦ AI workspace'],['ctx','Контекст'],['pd','План дня'],['ins','Инсайты']].map(([key,title])=><button key={key} className={tab===key?'on':''} onClick={()=>void selectTab(key)}>{title}</button>)}</div><div className="ey" style={{marginTop:22}}>Your personal operating system</div>
  {tab==='ctx'?<><h1 style={{fontSize:38}}>Контекст</h1><p>Данные вашего рабочего пространства</p><div className="g4">{['Задачи','События','Цели','Привычки','Сессии'].map((l,i)=><div key={l} className="tile" style={{background:'#ffffff12'}}><div className="lab">{l}</div><b>{counts[i]??'—'}</b></div>)}</div>
  <p>{status?.provider==='ollama'?'Модель Ollama.':status?.provider==='gigachat'?'Обработка через GigaChat по отдельному согласию.':status?.message||'Провайдер AI не определён.'}</p>{allowed&&<div className="ac"><select aria-label="История диалогов" value={conversationId||''} onChange={e=>e.target.value?void openConversation(+e.target.value).catch(err=>setError(err.message)):newConversation()}><option value="">Новый диалог</option>{conversations.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select><button className="btn" onClick={newConversation}>Новый диалог</button><button className="btn" disabled={!conversationId} onClick={()=>void clearConversation().catch(e=>setError(e.message))}>Очистить диалог</button></div>}</>:
  tab==='goal'?<><h1 style={{fontSize:38}}>Разложить большую цель</h1><GoalPlanner onDiscuss={()=>setTab('ws')} onChanged={()=>onChanged?.()}/></>:tab==='ins'?<><h1 style={{fontSize:38}}>Инсайты</h1>{allowed?(insights.length?insights.map((i,n)=><div className="msg" key={n}>{i}</div>):<p>Пока нет персональных рекомендаций.</p>):<a className="btn p" href="#plans">Персональные рекомендации · PRO</a>}</>:
  <><h1>Меньше хаоса.<br/><span>Больше ясности.</span></h1><p>Объединяй цели, задачи, календарь и привычки. AI-ассистент помогает увидеть главное и предлагает следующий шаг.</p><div className="tl">{[['Расставить приоритеты','Выделить главное из списка дел'],['Собрать план недели','Распределить нагрузку и свободное время'],['Разложить большую цель','Перевести результат в конкретные действия'],['Проверить нагрузку','Найти слишком плотные дни']].map(([title,note],i)=><button key={title} className={i===1?'l':''} disabled={Boolean(blocked)} onClick={()=>i===2&&goalPlanning?setTab('goal'):void send(title)}>{title}<small>{note}</small></button>)}</div>
  {allowed&&status&&!status.available&&<p role="status">{status.message} <button className="btn sm" onClick={()=>void api<AIStatus>('/ai/status').then(setStatus).catch(e=>setError(e.message))}>Проверить</button></p>}
  {consent?.required&&!consent.active?<div className="chat-consent-gate"><ShieldCheck/><h3>Нужно ваше согласие</h3><p>Для ответа GigaChat получит ваш вопрос и минимизированный контекст: события, задачи, цели, привычки и показатели нагрузки.</p><button className="privacy-link" onClick={()=>setPrivacy(true)}>Прочитать политику</button><label><input type="checkbox" checked={consentChecked} onChange={e=>setConsentChecked(e.target.checked)}/><span>Я явно соглашаюсь на передачу описанного контекста в GigaChat.</span></label><button className="primary" disabled={!consentChecked} onClick={()=>void acceptConsent().catch(e=>setError(e.message))}>Согласиться и продолжить</button></div>:<>{messages.length>0&&<div className="chat">{messages.map((item,index)=><div key={item.id??index} className={'msg '+(item.role==='user'?'u':'a')}>{item.content||'…'}{item.proposals?.map(proposal=><article className="action-proposal" key={proposal.id}><b>{proposal.title}</b><p>{proposal.description}</p>{proposal.status==='pending'?<div><button className="primary" onClick={()=>void updateProposal(proposal,'confirm')}>Подтвердить</button><button onClick={()=>editProposal(proposal)}>Изменить</button><button onClick={()=>void updateProposal(proposal,'cancel')}>Отменить</button></div>:<small>{proposal.status==='confirmed'?'Подтверждено':'Отменено'}</small>}</article>)}</div>)}<div ref={endRef}/></div>}<form className="inp" onSubmit={e=>{e.preventDefault();void send()}}><input aria-label="Сообщение ассистенту" placeholder="Что нужно спланировать или прояснить?" maxLength={4000} value={text} onChange={e=>setText(e.target.value)}/>{sending?<button type="button" onClick={stop} aria-label="Остановить">■</button>:<button aria-label="Отправить" disabled={Boolean(blocked)}>➤</button>}</form></>}
  {locked&&<div className="msg"><h3>Нужен тариф PRO</h3><a href="#plans">Посмотреть тарифы</a></div>}</>}
  {error&&<div role="alert" className="msg">{error} <button className="btn sm" onClick={retry}>Повторить</button></div>}{privacy&&<PrivacyPolicy onClose={()=>setPrivacy(false)}/>}</div>
}
