import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Check, CreditCard, RefreshCw, ShieldCheck, Sparkles, X } from 'lucide-react';
import { api } from '../lib/api'
import type { BillingAction, BillingCatalog, BillingInterval, BillingPayment, BillingPlan, PlanCode, Subscription } from '../types'
import { Empty, Loading, Modal } from './UI';

const money=(value:string,currency='RUB')=>new Intl.NumberFormat('ru-RU',{style:'currency',currency,minimumFractionDigits:2}).format(Number(value))
const date=(value?:string)=>value?new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric'}).format(new Date(value)):'—'
const statusLabel:Record<string,string>={free:'Бесплатный',pending:'Ожидает оплаты',active:'Активна',past_due:'Проблема с оплатой',cancel_scheduled:'Автопродление отключено',canceled:'Отменена',expired:'Истекла'}

export function BillingPage({subscription,onSubscription,redirect=(url:string)=>window.location.assign(url)}:{subscription:Subscription|null;onSubscription:(value:Subscription)=>void;redirect?:(url:string)=>void}) {
  const [catalog,setCatalog]=useState<BillingCatalog|null>(null)
  const [current,setCurrent]=useState<Subscription|null>(subscription)
  const [interval,setInterval]=useState<BillingInterval>('monthly')
  const [loading,setLoading]=useState(!subscription)
  const [working,setWorking]=useState<PlanCode|null>(null)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const load=async()=>{setLoading(true);setError('');try{const [plans,sub]=await Promise.all([api<BillingCatalog>('/billing/plans'),api<Subscription>('/billing/subscription')]);setCatalog(plans);setCurrent(sub);onSubscription(sub)}catch(err){setError(err instanceof Error?err.message:'Не удалось загрузить подписку')}finally{setLoading(false)}}
  useEffect(()=>{void load()},[])
  const update=(value:Subscription)=>{setCurrent(value);onSubscription(value)}
  const checkout=async(plan:BillingPlan)=>{setWorking(plan.code);setError('');setNotice('');try{
    const result=await api<{payment_id:number;confirmation_url:string}>('/billing/checkout',{method:'POST',body:JSON.stringify({plan_code:plan.code,billing_interval:interval})})
    sessionStorage.setItem('axel_billing_payment_id',String(result.payment_id))
    redirect(result.confirmation_url)
  }catch(err){setError(err instanceof Error?err.message:'Не удалось перейти к оплате');setWorking(null)}}
  const schedule=async(plan:BillingPlan)=>{setWorking(plan.code);setError('');try{const result=await api<BillingAction>('/billing/change-plan',{method:'POST',body:JSON.stringify({plan_code:plan.code,billing_interval:interval})});update(result.subscription);setNotice(result.message)}catch(err){setError(err instanceof Error?err.message:'Не удалось запланировать смену')}finally{setWorking(null)}}
  const choose=async(plan:BillingPlan)=>{
    if(plan.code==='free'){await cancel();return}
    if(current?.effective_plan_code==='free')await checkout(plan);else await schedule(plan)
  }
  const cancel=async()=>{if(!confirm('Отключить автопродление? Оплаченный доступ сохранится до конца периода.'))return;setWorking('free');setError('');try{const result=await api<BillingAction>('/billing/cancel',{method:'POST'});update(result.subscription);setNotice(result.message)}catch(err){setError(err instanceof Error?err.message:'Не удалось отключить автопродление')}finally{setWorking(null)}}
  const resume=async()=>{setWorking(current?.plan_code||'pro');setError('');try{const result=await api<BillingAction>('/billing/resume',{method:'POST'});update(result.subscription);setNotice(result.message)}catch(err){setError(err instanceof Error?err.message:'Не удалось возобновить подписку')}finally{setWorking(null)}}
  if(loading&&!catalog)return <Loading/>
  if(error&&!catalog)return <div className="page"><Empty icon={AlertTriangle} title="Подписка недоступна" text={error}/><button className="primary billing-retry" onClick={()=>void load()}><RefreshCw/> Повторить</button></div>
  const plans=catalog?.plans||[]
  if(!plans.length)return <div className="page"><Empty icon={CreditCard} title="Тарифы пока не опубликованы" text="Попробуйте обновить страницу позже."/></div>
  const discount=plans.find(p=>p.code==='pro')?.yearly_discount_percent
  return <div><div className="hd"><div><div className="ey">Plans</div><h1>Тарифы</h1><p>Выбери уровень возможностей, который соответствует твоему ритму.</p></div><div className="seg" role="group" aria-label="Интервал оплаты">{(['monthly','yearly'] as const).map(value=><button key={value} className={interval===value?'on':''} aria-pressed={interval===value} onClick={()=>setInterval(value)}>{value==='monthly'?'Месячная оплата':'Годовая оплата'} {value==='yearly'&&!!discount&&<span className="pl lm" style={{padding:'2px 8px'}}>−{discount}%</span>}</button>)}</div></div>
    {current?.effective_plan_code!=='free'&&<section className="billing-summary" aria-live="polite"><div><span>Текущий тариф</span><b>{current?.effective_plan_code.toUpperCase()}</b><small>{statusLabel[current?.status||'free']||current?.status}</small></div><div><span>{current?.cancel_at_period_end?'Доступ до':'Следующее списание'}</span><b>{date(current?.cancel_at_period_end?current.access_until:current?.next_billing_at)}</b><small>{current?.scheduled_plan_code&&`Затем ${current.scheduled_plan_code.toUpperCase()}`}</small></div>{current?.status==='past_due'&&<div className="billing-warning"><AlertTriangle/><span><b>Не удалось продлить подписку</b><small>Доступ сохранён на льготный период. Следующая попытка: {date(current.next_retry_at)}</small></span></div>}</section>}
    {catalog?.checkout_available&&catalog.recurring_payments_available&&<div className="cd billing-mode"><span className="ic sm lm">✓</span><div><b>Оплата с автопродлением</b><br/><small>Следующий период оплачивается автоматически. Автопродление можно отключить в подписке.</small></div></div>}
    {!catalog?.checkout_available&&current?.effective_plan_code==='free'&&<div className="cd billing-mode" role="status"><AlertTriangle/><span><b>Оплата пока недоступна</b><small>{catalog?.checkout_unavailable_message||'Платёжный провайдер ещё не настроен.'}</small></span></div>}
    {catalog?.checkout_available&&!catalog.recurring_payments_available&&current?.effective_plan_code==='free'&&<div className="cd billing-mode" role="status"><span className="ic sm lm">✓</span><span><b>Оплата без автопродления</b><br/><small>Карта не сохраняется. Вы оплачиваете один выбранный период, следующий можно будет оплатить отдельно.</small></span></div>}
    {error&&<div className="form-error" role="alert">{error}</div>}{notice&&<div className="form-success" role="status">{notice}</div>}
    <section className="g" style={{maxWidth:1100,margin:"14px auto 0"}} aria-label="Тарифные планы">{plans.map(plan=><PlanCard key={plan.code} plan={plan} interval={interval} current={current} working={working!==null} checkoutAvailable={Boolean(catalog?.checkout_available)} onChoose={()=>void choose(plan)}/>)}</section>
    {current?.cancel_at_period_end&&current.effective_plan_code!=='free'&&<section className="billing-renew card"><div><ShieldCheck/><span><b>{current.can_resume?'Автопродление отключено':'Оплачен один период'}</b><small>{current.can_resume?`Доступ сохранится до ${date(current.current_period_end)}. До этой даты подписку можно возобновить.`:`Доступ сохранится до ${date(current.current_period_end)}. Следующий период можно будет оплатить отдельно.`}</small></span></div>{current.can_resume&&<button className="primary" onClick={()=>void resume()} disabled={Boolean(working)}>Возобновить подписку</button>}</section>}
    {current?.effective_plan_code!=='free'&&!current?.cancel_at_period_end&&<button className="billing-cancel" onClick={()=>void cancel()} disabled={Boolean(working)}>Отменить автопродление</button>}
    <p className="cd lm payment-note"><ShieldCheck/> Данные карты обрабатывает ЮKassa. Axel One не получает и не хранит номер карты или CVC.</p>
  </div>
}

function PlanCard({plan,interval,current,working,checkoutAvailable,onChoose}:{plan:BillingPlan;interval:BillingInterval;current:Subscription|null;working:boolean;checkoutAvailable:boolean;onChoose:()=>void}){
  const selected=current?.effective_plan_code===plan.code
  const price=interval==='monthly'?plan.monthly_price:plan.yearly_price
  const button=selected?'Текущий тариф':plan.code==='free'?'Перейти на FREE':plan.code==='pro'?'Попробовать PRO':'Получить EXECUTIVE'
  const checkoutBlocked=current?.effective_plan_code==='free'&&plan.code!=='free'&&!checkoutAvailable
  const onePeriodLocked=current?.effective_plan_code!=='free'&&current?.cancel_at_period_end&&!current.can_resume&&!selected
  const buttonText=working?'Подождите…':!plan.available?'Скоро':checkoutBlocked?'Оплата недоступна':onePeriodLocked?'После окончания периода':button
  const pro=plan.code==='pro'
  const title={free:'Для спокойного старта',pro:'AI для ежедневной ясности',executive:'Контур расширенной аналитики'}[plan.code]
  const description={free:'Базовый план для тех, кто хочет попробовать.',pro:'Умное планирование и глубокий анализ вашей энергии.',executive:'Для тех, кому нужны максимальные данные.'}[plan.code]
  return <article className={'pc s4'+(pro?' hot':'')} aria-label={'Тариф '+plan.name}>{pro&&<div className="pop">✦ <span>Самый популярный</span></div>}
    <div className={'pt'+(pro?' g2':'')}><span className="pl" role="heading" aria-level={2} style={{background:'#fff',color:'#1e1e1e'}}>{plan.name}</span><h3>{title}</h3><p>{description}</p><div className="big">{money(price,plan.currency)}<small>{interval==='monthly'?' /мес':plan.code==='free'?' навсегда':' за год'}</small></div>
    {interval==='yearly'&&plan.code!=='free'&&<div className="eco"><span>≈ {money(plan.yearly_monthly_equivalent,plan.currency)} в месяц</span><span className="pl lm">Экономия {money(plan.yearly_savings,plan.currency)}</span></div>}</div><div className="pf">{plan.features.map(x=><div key={x}><b>✓</b>{x}</div>)}{plan.code==='executive'&&<div className="pn">Глубокие Executive-модули подключаются по мере выпуска. Карточка не обещает ещё не реализованные отчёты.</div>}</div>
    <button className={'btn '+(selected?'cur':'d')} disabled={selected||working||!plan.available||checkoutBlocked||onePeriodLocked} onClick={onChoose} aria-label={buttonText+', '+(interval==='monthly'?'месячная':'годовая')+' оплата'}>{buttonText}{pro&&!selected&&!checkoutBlocked&&!working&&' →'}</button>{current?.scheduled_plan_code===plan.code&&<small>Запланировано с {date(current.scheduled_change_at)}</small>}</article>
}

export function BillingReturnPage({onSubscription,onOpenBilling}:{onSubscription:(value:Subscription)=>void;onOpenBilling:()=>void}){
  const [state,setState]=useState<'checking'|'pending'|'succeeded'|'canceled'|'error'>('checking')
  const [message,setMessage]=useState('Проверяем подтверждение от ЮKassa…')
  const paymentId=useMemo(()=>new URLSearchParams(location.search).get('payment_id')||sessionStorage.getItem('axel_billing_payment_id'),[])
  useEffect(()=>{if(!paymentId){setState('error');setMessage('Не найден идентификатор платежа. Откройте раздел подписки.');return}
    let stopped=false;let timer:number|undefined;let attempts=0
    const poll=async()=>{try{const payment=await api<BillingPayment>(`/billing/payments/${paymentId}`);if(stopped)return
      if(payment.status==='succeeded'){const sub=await api<Subscription>('/billing/subscription');if(stopped)return;onSubscription(sub);sessionStorage.removeItem('axel_billing_payment_id');setState('succeeded');setMessage('Оплата подтверждена. Возможности тарифа уже доступны.');return}
      if(payment.status==='refunded'){setState('error');setMessage('Платёж возвращён. Актуальный доступ доступен в разделе подписки.');return}
      if(payment.status==='canceled'){setState('canceled');setMessage('Платёж отменён. Деньги не списаны.');return}
      attempts+=1;setState('pending');setMessage('ЮKassa ещё обрабатывает платёж. Сервер повторно проверит статус и включит доступ после подтверждения оплаты.');if(attempts<20)timer=window.setTimeout(()=>void poll(),2000)
    }catch(err){if(!stopped){setState('error');setMessage(err instanceof Error?err.message:'Не удалось проверить платёж')}}}
    void poll();return()=>{stopped=true;if(timer)clearTimeout(timer)}
  },[paymentId])
  return <main className="billing-return"><section className={`return-card ${state}`} aria-live="polite">{state==='checking'||state==='pending'?<span className="return-spinner"><RefreshCw/></span>:state==='succeeded'?<span className="return-success"><Check/></span>:<span className="return-error"><X/></span>}<h1>{state==='succeeded'?'Оплата подтверждена':state==='canceled'?'Платёж отменён':state==='error'?'Не удалось проверить оплату':'Проверяем оплату'}</h1><p>{message}</p><button className="primary" onClick={onOpenBilling}>{state==='pending'?'Проверить в разделе подписки':'Перейти к подписке'}</button><small>Тариф активируется только после серверной проверки статуса в ЮKassa.</small></section></main>
}

export function SubscriptionSettingsCard({subscription,onOpen}:{subscription:Subscription|null;onOpen:()=>void}){
  return <section className="card settings-section subscription-settings"><div className="settings-title"><span><CreditCard/></span><div><h3>Подписка</h3><p>{subscription?`${subscription.effective_plan_code.toUpperCase()} · ${statusLabel[subscription.status]||subscription.status}`:'Загружаем состояние подписки…'}</p></div></div><div className="account-row"><div><b>{subscription?.cancel_at_period_end?'Доступ оплачен до':'Следующее списание'}</b><p>{date(subscription?.cancel_at_period_end?subscription.access_until:subscription?.next_billing_at)}</p></div><button type="button" className="secondary" onClick={onOpen}>Управлять подпиской</button></div></section>
}

export function SubscriptionUpsell({requiredPlan='PRO',onClose,onOpen}:{requiredPlan?:string;onClose:()=>void;onOpen:()=>void}){
  return <Modal title="Возможность входит в подписку" onClose={onClose}><div className="subscription-upsell"><Sparkles/><h3>Нужен тариф {requiredPlan}</h3><p>Ваши данные останутся на месте. После оплаты доступ включится, когда сервер подтвердит статус в ЮKassa.</p><div className="modal-actions"><button className="secondary" onClick={onClose}>Не сейчас</button><button className="primary" onClick={onOpen}>Посмотреть тарифы</button></div></div></Modal>
}
