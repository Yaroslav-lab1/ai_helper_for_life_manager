import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'

import App from './App'

const user = {id:1,email:'user@example.com',name:'User',timezone:'Europe/Moscow',avatar_color:'#000',email_verified:true,created_at:'2026-01-01T00:00:00Z'}
const settings = {theme:'light',language:'ru',notifications_enabled:true,daily_digest_time:'08:00',workday_start:'09:00',workday_end:'18:00',weekly_focus_hours:20,compact_mode:false,ai_tone:'supportive'}
const freeSubscription = {plan_code:'free',status:'free',effective_plan_code:'free',entitlements:['calendar','tasks','goals','habits','basic_analytics'],cancel_at_period_end:false,retry_count:0}
const json = (body: unknown, status=200) => new Response(JSON.stringify(body), {status,headers:{'Content-Type':'application/json'}})

beforeEach(() => {
  window.history.replaceState({}, '', '/')
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.endsWith('/auth/login')) return json({access_token:'access',refresh_token:'refresh',expires_in:900,user})
    if (url.endsWith('/auth/me')) return json(user)
    if (url.endsWith('/settings')) return json(settings)
    if (url.endsWith('/billing/subscription')) return json(freeSubscription)
    if(url.endsWith('/notifications'))return json({items:[],unread:0})
    if(url.endsWith('/dashboard'))return json({recommendation:null})
    return json([])
  }))
})

it('logs in, stores the session, and applies the profile theme', async () => {
  const actor = userEvent.setup()
  render(<App/>)
  await actor.type(screen.getByLabelText('Email'), 'user@example.com')
  await actor.type(screen.getByLabelText('Пароль'), 'password')
  await actor.click(screen.getByRole('button', {name:/Войти в Axel One/}))

  expect(await screen.findByRole('heading',{name:/Твой день, твой ритм/})).toBeInTheDocument()
  expect(sessionStorage.getItem('axel_access')).toBe('access')
  await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'))
  expect(localStorage.getItem('axel_theme')).toBe('light')
})

it('restores an existing access session before showing the application', async () => {
  sessionStorage.setItem('axel_access', 'existing-access')
  render(<App/>)

  expect(await screen.findByRole('heading',{name:/Твой день, твой ритм/})).toBeInTheDocument()
  const calls = vi.mocked(fetch).mock.calls.map(([url]) => String(url))
  expect(calls.some(url => url.endsWith('/auth/me'))).toBe(true)
  expect(calls.some(url => url.endsWith('/settings'))).toBe(true)
})

it('offers PRO instead of opening an empty chat for a FREE user',async()=>{
  const actor=userEvent.setup()
  render(<App/>)
  await actor.type(screen.getByLabelText('Email'),'user@example.com')
  await actor.type(screen.getByLabelText('Пароль'),'password')
  await actor.click(screen.getByRole('button',{name:/Войти в Axel One/}))
  await screen.findByRole('heading',{name:/Твой день, твой ритм/});
  await actor.click(screen.getByTitle('AI-ассистент'))
  await actor.click(await screen.findByRole('button',{name:/Расставить приоритеты/}))
  expect(await screen.findByRole('heading',{name:'Нужен тариф PRO'})).toBeInTheDocument()
})

it('opens a password reset link when there is already an authenticated session',async()=>{
  sessionStorage.setItem('axel_access','existing')
  window.history.replaceState({},'','/reset-password?token=fixture')
  render(<App/>)
  expect(await screen.findByRole('heading',{name:'Новый пароль'})).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Новый пароль'),'fixture-password-2026')
  await userEvent.click(screen.getByRole('button',{name:/Сохранить пароль/}))
  await waitFor(()=>expect(vi.mocked(fetch).mock.calls.some(([url,init])=>String(url).endsWith('/auth/reset-password')&&JSON.parse(String(init?.body)).token==='fixture')).toBe(true))
})
