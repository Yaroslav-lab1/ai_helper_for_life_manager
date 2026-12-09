import { useEffect, useRef, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { api, session } from './lib/api'
import type { Settings, Subscription, Tokens, User } from './types'
import Workspace from './workspace/Workspace'
import { Logo } from './components/Logo'
import { PrivacyPolicy } from './components/PrivacyPolicy'
import { RequisitesPage } from './components/RequisitesPage'
import { LEGAL_DETAILS } from './legal'
import { bindTheme, persistTheme, storedTheme, type ThemePreference } from './lib/theme'
import { BillingReturnPage } from './components/BillingPage'

type SiteRoute = 'app'|'requisites'|'billingReturn'|'verify'|'reset'

const routeFromLocation=():SiteRoute=>{const path=window.location.pathname.replace(/\/$/,'');return path==='/requisites'?'requisites':path==='/billing/return'?'billingReturn':path==='/verify-email'?'verify':path==='/reset-password'?'reset':'app'}

export default function App() {
  const [user,setUser]=useState<User|null>(null)
  const [checking,setChecking]=useState(true)
  const [route,setRoute]=useState<SiteRoute>(routeFromLocation)
  const [subscription,setSubscription]=useState<Subscription|null>(null)
  const [theme,setThemeState]=useState<ThemePreference>(()=>storedTheme())
  useEffect(()=>bindTheme(theme),[theme])
  useEffect(()=>{if(!session.access){setChecking(false);return}Promise.all([api<User>('/auth/me'),api<Settings>('/settings')]).then(([currentUser,currentSettings])=>{setUser(currentUser);setTheme(currentSettings.theme as ThemePreference);void api<Subscription>('/billing/subscription').then(setSubscription).catch(()=>undefined)}).catch(()=>session.clear()).finally(()=>setChecking(false))},[])
  useEffect(()=>{const syncRoute=()=>setRoute(routeFromLocation());window.addEventListener('popstate',syncRoute);return()=>window.removeEventListener('popstate',syncRoute)},[])

  const openRequisites=()=>{
    window.history.pushState({axelRoute:'requisites'},'', '/requisites')
    setRoute('requisites')
    window.scrollTo({top:0})
  }
  const closeRequisites=()=>{
    if(window.history.state?.axelRoute==='requisites')window.history.back()
    else{
      window.history.replaceState({},'', '/')
      setRoute('app')
      window.scrollTo({top:0})
    }
  }
  if(route==='requisites')return <RequisitesPage onBack={closeRequisites}/>
  const setTheme=(next:ThemePreference)=>{persistTheme(next);setThemeState(next)}
  const authenticated=(tokens:Tokens)=>{session.save(tokens);setUser(tokens.user);void api<Settings>('/settings').then(current=>setTheme(current.theme as ThemePreference));void api<Subscription>('/billing/subscription').then(setSubscription).catch(()=>undefined)}
  const logout=()=>{void api('/auth/logout',{method:'POST'}).catch(()=>undefined).finally(()=>{session.clear();setUser(null);setSubscription(null)})}
  if(checking)return <div className="app-loader"><Logo/><span>Собираем ваш день…</span></div>
  if(!user||route==='verify'||route==='reset')return <AuthScreen key={route} onAuth={authenticated} onRequisites={openRequisites} onBack={()=>{if(route==='verify'||route==='reset'){window.history.replaceState({},'', '/');setRoute('app')}}}/>
  const openBilling=()=>{window.history.replaceState({},'', '/#plans');setRoute('app')}
  if(route==='billingReturn')return <BillingReturnPage onSubscription={setSubscription} onOpenBilling={openBilling}/>
  return <Workspace key={user.id} user={user} onUser={setUser} subscription={subscription} onSubscription={setSubscription} onTheme={setTheme} logout={logout} onRequisites={openRequisites}/>
}

function AuthScreen({onAuth,onRequisites,onBack}:{onAuth:(tokens:Tokens)=>void;onRequisites:()=>void;onBack:()=>void}) {
  const pathMode=window.location.pathname.endsWith('/reset-password')?'reset':window.location.pathname.endsWith('/verify-email')?'verify':'login'
  const [mode,setMode]=useState<'login'|'register'|'forgot'|'reset'|'verify'>(pathMode)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const [loading,setLoading]=useState(false)
  const [privacy,setPrivacy]=useState(false)
  const [form,setForm]=useState({name:'',email:'',password:'',newPassword:''})
  const verifiedToken=useRef<string|null>(null)
  useEffect(()=>{if(mode!=='verify')return;const token=new URLSearchParams(location.search).get('token');if(!token){setError('Ссылка подтверждения неполная');return}if(verifiedToken.current===token)return;verifiedToken.current=token;setLoading(true);api<{message:string}>('/auth/verify-email',{method:'POST',body:JSON.stringify({token})}).then(data=>setNotice(data.message)).catch(err=>setError(err instanceof Error?err.message:'Не удалось подтвердить email')).finally(()=>setLoading(false))},[mode])
  const submit=async(event:React.FormEvent)=>{
    event.preventDefault();setError('');setNotice('');setLoading(true)
    try{
      if(mode==='forgot'){const result=await api<{message:string}>('/auth/forgot-password',{method:'POST',body:JSON.stringify({email:form.email})});setNotice(result.message);return}
      if(mode==='reset'){const token=new URLSearchParams(location.search).get('token');if(!token)throw new Error('Ссылка сброса неполная');const result=await api<{message:string}>('/auth/reset-password',{method:'POST',body:JSON.stringify({token,new_password:form.newPassword})});setNotice(result.message);return}
      const body=mode==='login'?{email:form.email,password:form.password}:{name:form.name,email:form.email,password:form.password,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone}
      onAuth(await api<Tokens>(`/auth/${mode}`,{method:'POST',body:JSON.stringify(body)}))
    }catch(err){setError(err instanceof Error?err.message:'Ошибка авторизации')}finally{setLoading(false)}
  }
  const demo=()=>{setForm({name:'Алексей',email:'demo@axel.one',password:import.meta.env.VITE_DEMO_PASSWORD||'',newPassword:''});setMode('login')}
  const demoEnabled=import.meta.env.VITE_ENABLE_DEMO_LOGIN==='true'
  return <div className="auth-layout premium-auth">
    <section className="auth-form-wrap"><form className="auth-form" onSubmit={submit}><Logo/><div><span className="eyebrow">Добро пожаловать</span><h2>{mode==='register'?'Создайте своё пространство':mode==='forgot'?'Восстановление доступа':mode==='reset'?'Новый пароль':mode==='verify'?'Подтверждение email':'Продолжим с главного'}</h2><p>{mode==='register'?'Axel поможет собрать вашу персональную систему.':mode==='forgot'?'Мы отправим одноразовую ссылку, если аккаунт существует.':mode==='reset'?'Задайте новый пароль длиной не менее 12 символов.':mode==='verify'?'Проверяем одноразовую ссылку.':'Войдите, чтобы увидеть актуальный план и рекомендации.'}</p></div>
      {(mode==='login'||mode==='register')&&<div className="auth-tabs"><button type="button" className={mode==='login'?'active':''} onClick={()=>setMode('login')}>Войти</button><button type="button" className={mode==='register'?'active':''} onClick={()=>setMode('register')}>Регистрация</button></div>}
      {mode==='register'&&<label>Как вас зовут<input required minLength={2} value={form.name} onChange={event=>setForm({...form,name:event.target.value})} placeholder="Имя и фамилия"/></label>}
      {(mode==='login'||mode==='register'||mode==='forgot')&&<label>Email<input required type="email" value={form.email} onChange={event=>setForm({...form,email:event.target.value})} placeholder="you@example.com"/></label>}
      {(mode==='login'||mode==='register')&&<label>Пароль<input required type="password" minLength={mode==='register'?12:1} value={form.password} onChange={event=>setForm({...form,password:event.target.value})} placeholder={mode==='register'?'Минимум 12 символов':'Ваш пароль'}/></label>}
      {mode==='reset'&&<label>Новый пароль<input required type="password" minLength={12} value={form.newPassword} onChange={event=>setForm({...form,newPassword:event.target.value})} placeholder="Минимум 12 символов"/></label>}
      {error&&<div className="form-error">{error}</div>}{notice&&<div className="form-success">{notice}</div>}
      {mode!=='verify'&&<button className="primary wide" disabled={loading}>{loading?'Подождите…':mode==='login'?'Войти в Axel One':mode==='register'?'Создать аккаунт':mode==='forgot'?'Отправить ссылку':'Сохранить пароль'}<ChevronRight/></button>}
      {mode==='login'&&<button className="demo-button" type="button" onClick={()=>setMode('forgot')}>Забыли пароль?</button>}
      {(mode==='forgot'||mode==='reset'||mode==='verify')&&<button className="demo-button" type="button" onClick={()=>{setMode('login');onBack()}}>Вернуться ко входу</button>}
      {demoEnabled&&mode==='login'&&<><button className="demo-button" type="button" onClick={demo}>Заполнить данные локального демо-аккаунта</button><small className="form-note">Доступно только в development</small></>}
      <div className="auth-legal"><div><button className="privacy-link" type="button" onClick={()=>setPrivacy(true)}>Политика конфиденциальности</button><a className="privacy-link" href="/requisites" onClick={event=>{event.preventDefault();onRequisites()}}>Контакты и реквизиты</a></div><small>Самозанятая · ИНН {LEGAL_DETAILS.taxId}</small></div>
    </form></section>
    {privacy&&<PrivacyPolicy onClose={()=>setPrivacy(false)}/>}
  </div>
}
