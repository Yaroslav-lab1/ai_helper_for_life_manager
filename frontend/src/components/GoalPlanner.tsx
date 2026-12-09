import { useEffect, useState } from 'react';
import { AlertTriangle, CalendarDays, CheckCircle2, CheckSquare2, ChevronDown, Flame, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { api } from '../lib/api';


import type { AIConsent, Goal, GoalPlan, GoalPlanPayload } from '../types';
import { Loading, Modal } from './UI';
import { PrivacyPolicy } from './PrivacyPolicy'


const ruDate = (value?:string, withTime=false) => value ? new Intl.DateTimeFormat('ru-RU', withTime?{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}:{day:'numeric',month:'short'}).format(new Date(value)) : 'Без срока'
export function GoalPlanner({onChanged,onDiscuss}:{onChanged:()=>void;onDiscuss:()=>void}){
  const [goals,setGoals]=useState<Goal[]|null>(null);const [plans,setPlans]=useState<Record<number,GoalPlan|null>>({});const [working,setWorking]=useState<number|null>(null);const [preview,setPreview]=useState<{goal:Goal;plan:GoalPlan}|null>(null);const [consentRequest,setConsentRequest]=useState<{goal:Goal;regenerate:boolean;consent:AIConsent}|null>(null);const [error,setError]=useState('')
  const load=async()=>{const items=await api<Goal[]>('/goals');setGoals(items);const rows=await Promise.all(items.map(async goal=>[goal.id,await api<GoalPlan>(`/goals/${goal.id}/plan`).catch(()=>null)] as const));setPlans(Object.fromEntries(rows))}
  useEffect(()=>{void load().catch(e=>setError(e.message))},[])
  const runGenerate=async(goal:Goal,regenerate=false)=>{setWorking(goal.id);setError('');try{const plan=await api<GoalPlan>(`/goals/${goal.id}/${regenerate?'regenerate-plan':'generate-plan'}`,{method:'POST',body:JSON.stringify({reason:regenerate?'Изменились условия или пользователь запросил пересмотр':undefined})});setPlans(prev=>({...prev,[goal.id]:plan}))}catch(err){setError(err instanceof Error?err.message:'Не удалось составить план')}finally{setWorking(null)}}
  const generate=async(goal:Goal,regenerate=false)=>{setError('');try{const consent=await api<AIConsent>('/settings/ai-consent');if(consent.required&&!consent.active){setConsentRequest({goal,regenerate,consent});return}await runGenerate(goal,regenerate)}catch(err){setError(err instanceof Error?err.message:'Не удалось проверить настройки AI')}}
  const acceptConsentAndGenerate=async()=>{if(!consentRequest)return;const request=consentRequest;const accepted=await api<AIConsent>('/settings/ai-consent',{method:'POST',body:JSON.stringify({accepted:true,policy_version:request.consent.policy_version})});if(!accepted.active)throw new Error('Не удалось сохранить согласие');setConsentRequest(null);void runGenerate(request.goal,request.regenerate)}
  const editPlan=async(goal:Goal,plan:GoalPlan)=>{const strategy=window.prompt('Измените стратегию плана',plan.plan.strategy);if(!strategy?.trim())return;const updated=await api<GoalPlan>(`/goals/${goal.id}/plan`,{method:'PATCH',body:JSON.stringify({plan:{...plan.plan,strategy:strategy.trim()},reason:'Стратегия изменена пользователем'})});setPlans(prev=>({...prev,[goal.id]:updated}))}
  const cancelPlan=async(goal:Goal)=>{await api(`/goals/${goal.id}/plan/cancel`,{method:'POST'});setPlans(prev=>({...prev,[goal.id]:prev[goal.id]?{...prev[goal.id]!,status:'cancelled'}:null}))}
  if(!goals)return error?<p role="alert">{error}</p>:<Loading/>
  return <div className="goal-planning">{error&&<p role="alert">{error}</p>}{goals.length?goals.map(goal=>{
    const plan=plans[goal.id]
    return <section className="msg" key={goal.id}><h3>{goal.title}</h3>
      {working===goal.id?<p>AI составляет план…</p>:plan&&plan.status!=='cancelled'?<GoalAIPlan plan={plan} onApply={()=>setPreview({goal,plan})} onEdit={()=>void editPlan(goal,plan).catch(e=>setError(e.message))} onRegenerate={()=>void generate(goal,true)} onDiscuss={onDiscuss} onCancel={()=>void cancelPlan(goal).catch(e=>setError(e.message))}/>:<button className="btn p" onClick={()=>void generate(goal,Boolean(plan))}>Составить план</button>}
    </section>
  }):<p>Целей пока нет. <a href="#goals">Создать цель</a></p>}
    {preview&&<PlanApplyModal goal={preview.goal} plan={preview.plan} onClose={()=>setPreview(null)} onApplied={()=>{setPreview(null);void load();onChanged()}}/>}
    {consentRequest&&<GoalAIConsentModal consent={consentRequest.consent} onClose={()=>setConsentRequest(null)} onAccept={acceptConsentAndGenerate}/>}
  </div>
}

function GoalAIConsentModal({consent,onClose,onAccept}:{consent:AIConsent;onClose:()=>void;onAccept:()=>Promise<void>}){
  const [checked,setChecked]=useState(false);const [privacy,setPrivacy]=useState(false);const [saving,setSaving]=useState(false);const [error,setError]=useState('')
  const accept=async()=>{if(!checked)return;setSaving(true);setError('');try{await onAccept()}catch(err){setError(err instanceof Error?err.message:'Не удалось сохранить согласие')}finally{setSaving(false)}}
  return <><Modal title="Согласие на использование GigaChat" onClose={onClose}><div className="goal-consent-dialog"><span className="goal-consent-icon"><ShieldCheck/></span><h3>Разрешить составление персонального плана?</h3><p>Для подготовки плана GigaChat получит описание цели и минимально необходимый контекст: события, задачи, привычки, показатели нагрузки и рабочие настройки.</p><button type="button" className="privacy-link inline" onClick={()=>setPrivacy(true)}>Прочитать политику конфиденциальности</button><label className="consent-check"><input type="checkbox" checked={checked} onChange={event=>setChecked(event.target.checked)}/><span>Я ознакомился(ась) с политикой версии {consent.policy_version} и явно соглашаюсь на описанную передачу данных в GigaChat.</span></label>{error&&<div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Отмена</button><button type="button" className="primary" disabled={!checked||saving} onClick={()=>void accept()}>{saving?'Сохраняем…':'Согласиться и составить план'}</button></div></div></Modal>{privacy&&<PrivacyPolicy onClose={()=>setPrivacy(false)}/>}</>
}

function GoalAIPlan({plan,onApply,onEdit,onRegenerate,onDiscuss,onCancel}:{plan:GoalPlan;onApply:()=>void;onEdit:()=>void;onRegenerate:()=>void;onDiscuss:()=>void;onCancel:()=>void}){
  const data=plan.plan
  return <section className="goal-ai-plan"><header><span><Sparkles/> AI-план · версия {plan.version}</span><em>{plan.status==='applied'?'Применён':'Черновик'}</em></header><h4>{data.goal_summary}</h4><p>{data.strategy}</p>
    {plan.diff&&<div className="plan-diff"><b>Что изменилось</b><span>Добавлено: {plan.diff.added.length} · Удалено: {plan.diff.removed.length} · Перенесено: {plan.diff.moved.length}</span><small>{plan.diff.reason}</small></div>}
    <div className="plan-sections">
      <details open><summary><b>Этапы</b><span>{data.milestones.length}</span><ChevronDown/></summary>{data.milestones.map((item,index)=><article key={index}><CheckCircle2/><span>{item.title}<small>до {ruDate(item.deadline)} · {item.success_criteria[0]}</small></span></article>)}</details>
      <details open><summary><b>Задачи</b><span>{data.tasks.length}</span><ChevronDown/></summary>{data.tasks.map((item,index)=><article key={index}><CheckSquare2/><span>{item.title}<small>{item.estimated_minutes} мин · {item.deadline?`до ${ruDate(item.deadline)}`:'без срока'}</small></span></article>)}</details>
      <details open><summary><b>Привычки</b><span>{data.habits.length}</span><ChevronDown/></summary>{data.habits.map((item,index)=><article key={index}><Flame/><span>{item.title}<small>{item.frequency} · {item.duration_minutes} мин</small></span></article>)}</details>
      <details><summary><b>Недельный ритм</b><span>{data.weekly_plan.length}</span><ChevronDown/></summary>{data.weekly_plan.map((item,index)=><article key={index}><CalendarDays/><span>{item.action}<small>{item.day_of_week} · {item.duration_minutes} мин</small></span></article>)}</details>
    </div>
    <div className="plan-insights"><div><b>Риски</b>{data.risks.map((item,index)=><p key={index}><AlertTriangle/> {item.risk}: {item.mitigation}</p>)}</div><div><b>Метрики</b>{data.progress_metrics.map((item,index)=><p key={index}><TrendingUp/> {item.name}: {item.target}</p>)}</div><strong><Sparkles/> Первый шаг: {data.first_next_action.title} · {data.first_next_action.estimated_minutes} мин</strong></div>
    <footer><button className="primary" onClick={onApply}>Применить весь план</button><button onClick={onApply}>Применить выбранные пункты</button><button onClick={onEdit}>Изменить план</button><button onClick={onRegenerate}>Составить заново</button><button onClick={onDiscuss}>Обсудить план с AI</button><button onClick={onCancel}>Отменить</button></footer>
  </section>
}

const planGroups:[keyof Pick<GoalPlanPayload,'milestones'|'tasks'|'habits'|'schedule_suggestions'>,string][]=[['milestones','Этапы цели'],['tasks','Задачи'],['habits','Привычки'],['schedule_suggestions','Календарные блоки']]
function PlanApplyModal({goal,plan,onClose,onApplied}:{goal:Goal;plan:GoalPlan;onClose:()=>void;onApplied:()=>void}){
  const initial=Object.fromEntries(planGroups.map(([key])=>[key,plan.plan[key].map((_,index)=>index)])) as Record<string,number[]>
  const [selected,setSelected]=useState<Record<string,number[]>>(initial);const [saving,setSaving]=useState(false);const [error,setError]=useState('')
  const toggle=(key:string,index:number)=>setSelected(prev=>({...prev,[key]:prev[key].includes(index)?prev[key].filter(item=>item!==index):[...prev[key],index]}))
  const apply=async()=>{setSaving(true);setError('');try{const components=planGroups.map(([key])=>key).filter(key=>selected[key].length);await api(`/goals/${goal.id}/plan/apply`,{method:'POST',body:JSON.stringify({confirm:true,components,selected_indices:selected})});onApplied()}catch(err){setError(err instanceof Error?err.message:'Не удалось применить план')}finally{setSaving(false)}}
  const itemTitle=(item:unknown)=>typeof item==='object'&&item!==null&&'title' in item?String((item as {title:string}).title):'Пункт плана'
  return <Modal title="Предпросмотр изменений" onClose={onClose}><div className="plan-preview"><p>Axel One создаст только отмеченные сущности. Старый план и существующие данные не удаляются.</p>{planGroups.map(([key,label])=><section key={key}><b>{label}</b>{plan.plan[key].map((item,index)=><label key={index}><input type="checkbox" checked={selected[key].includes(index)} onChange={()=>toggle(key,index)}/><span>{itemTitle(item)}</span></label>)}</section>)}{error&&<div className="form-error">{error}</div>}<div className="modal-actions"><button className="secondary" onClick={onClose}>Отменить</button><button className="primary" disabled={saving||!Object.values(selected).some(items=>items.length)} onClick={()=>void apply()}>{saving?'Применяю…':'Подтвердить применение'}</button></div></div></Modal>
}

