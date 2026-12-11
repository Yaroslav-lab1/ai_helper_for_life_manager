import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import Workspace from './Workspace'
import { eventTimes } from './forms'
import { makeViewModel, type Records, defaults } from './model'
import type { Task, Settings, User, Subscription } from '../types'
import { palettes } from './palette'

const user: User = {
  id: 81,
  name: 'Тест',
  timezone: 'Europe/Moscow',
  email: 'test@example.com',
  email_verified: true,
  avatar_color: '#000000',
  created_at: '2026-12-01',
}
const subscription: Subscription = {
  effective_plan_code: 'free',
  plan_code: 'free',
  status: 'free',
  entitlements: [],
  cancel_at_period_end: false,
  retry_count: 0,
}
const initial: Settings = {
  theme: 'light',
  language: 'ru',
  workday_start: '09:00',
  workday_end: '18:00',
  notifications_enabled: true,
  weekly_focus_hours: 12,
  daily_digest_time: '08:00',
  compact_mode: false,
  ai_tone: 'direct',
}
let settings: Settings, tasks: Task[], events: object[]
const reply = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } })
beforeEach(() => {
  window.history.replaceState({}, '', '/')
  settings = { ...initial }
  tasks = []
  events = []
  const history: object[] = []
  let health: { ts: string; v: Record<string, number> } | null = null
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: RequestInfo | URL, init: RequestInit = {}) => {
      const path = String(url).split('/api/v1')[1].split('?')[0],
        body = init.body ? JSON.parse(String(init.body)) : {}
      if (path === '/tasks' && init.method === 'POST') {
        const task = { ...body, id: tasks.length + 1, status: 'todo' }
        tasks.push(task)
        return reply(task)
      }
      if (path === '/tasks') return reply(tasks)
      if (path === '/events') return reply(events)
      if (path === '/manual-health') {
        if (init.method === 'PUT') health = { ts: new Date().toISOString(), v: { ...health?.v, [body.axis]: body.score } }
        return reply(health)
      }
      if (path === '/balance') {
        if (init.method === 'POST') history.unshift({ ...body, assessment_date: '2026-12-10' })
        return reply(history)
      }
      if (path === '/dashboard') return reply({ recommendation: null })
      if (path === '/settings') {
        if (init.method === 'PATCH') Object.assign(settings, body)
        return reply(settings)
      }
      if (path === '/billing/plans')
        return reply({
          plans: [
            {
              code: 'free',
              name: 'FREE',
              available: true,
              currency: 'RUB',
              features: ['Календарь'],
              monthly_price: '0.00',
              yearly_price: '0.00',
            },
          ],
          checkout_available: false,
        })
      if (path === '/billing/subscription') return reply(subscription)
      if (path === '/notifications') return reply({ items: [], unread: 0 })
      return reply([])
    }),
  )
})
function mount() {
  return render(
    <Workspace
      user={user}
      subscription={subscription}
      onSubscription={() => {}}
      onTheme={(t) => {
        document.documentElement.dataset.theme = t
      }}
      onUser={() => {}}
      logout={() => {}}
      onRequisites={() => {}}
    />,
  )
}
async function navigate(key: string) {
  await act(async () => {
    window.location.hash = key
    window.dispatchEvent(new Event('hashchange'))
  })
}
it('renders each primary destination and the profile through standard navigation', async () => {
  mount()
  expect(await screen.findByRole('heading', { name: /Твой день, твой ритм/ })).toBeVisible()
  const routes = [
    ['Календарь', 'Календарь'],
    ['Задачи', 'Задачи'],
    ['Цели', 'Цели'],
    ['Привычки', 'Привычки'],
    ['Здоровье', 'Здоровье'],
    ['Продуктивность', 'Продуктивность'],
    ['Баланс жизни', 'Баланс жизни'],
    ['AI-ассистент', /Меньше хаоса/],
    ['Тарифы', 'Тарифы'],
    ['Профиль и настройки', 'Профиль'],
  ] as const
  for (const [title, heading] of routes) {
    await userEvent.click(screen.getByTitle(title))
    expect(await screen.findByRole('heading', { name: heading, level: 1 })).toBeInTheDocument()
  }
})
it('uses one form from quick creation and the N shortcut, closes on Escape and reloads a saved task from the API', async () => {
  const actor = userEvent.setup(),
    app = mount()
  await screen.findByRole('heading', { name: /Твой день/ })
  await actor.click(screen.getByRole('button', { name: '+ Создать' }))
  await actor.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Задача' }))
  expect(screen.getByLabelText('Название')).toHaveFocus()
  await actor.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  await actor.keyboard('n')
  const dialog = screen.getByRole('dialog', { name: 'Новая задача' })
  await actor.type(within(dialog).getByLabelText('Название'), 'Проверить макет')
  fireEvent.change(within(dialog).getByLabelText('Дата'), { target: { value: '2026-12-10' } })
  await actor.click(within(dialog).getByRole('button', { name: 'Добавить' }))
  await waitFor(() => expect(tasks).toHaveLength(1))
  expect(tasks[0].due_at).toBe('2026-12-10T12:00:00')
  app.unmount()
  window.history.replaceState({}, '', '/#tasks')
  mount()
  expect((await screen.findAllByText('Проверить макет')).length).toBeGreaterThan(0)
})
it('switches between 42 month cells, seven week columns and a single selected day', async () => {
  window.history.replaceState({}, '', '/#calendar')
  const { container } = mount()
  await screen.findByRole('heading', { name: 'Календарь' })
  expect(container.querySelectorAll('.cal .cc')).toHaveLength(42)
  await userEvent.click(screen.getByRole('button', { name: 'Неделя' }))
  expect(container.querySelectorAll('.wk>div')).toHaveLength(7)
  await userEvent.click(screen.getByRole('button', { name: 'День' }))
  expect(await screen.findByText('На этот день ничего не запланировано')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Месяц' }))
  expect(container.querySelectorAll('.cal .cc')).toHaveLength(42)
  expect(eventTimes('2026-12-31', '23:45', 30)).toEqual({
    start_at: '2026-12-31T23:45:00',
    end_at: '2027-01-01T00:15:00',
  })
})
it('orders scheduled tasks and events by local time and counts events in the selected period', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-11T09:00:00Z'))
  const task = { id: 1, title: 'Утренняя задача', priority: 'medium', status: 'todo', due_at: '2026-12-11T06:00:00Z' } as Task
  tasks.push(task)
  const event = { id: 10, title: 'Дневная встреча', category: 'work', start_at: '2026-12-11T10:00:00Z', end_at: '2026-12-11T11:00:00Z' }
  events.push(event, { ...event, id: 11, start_at: '2027-01-02T10:00:00Z', end_at: '2027-01-02T11:00:00Z' })
  const { container } = mount()
  await screen.findByText('Дневная встреча')
  const rows = screen.getByText('Расписание на сегодня').closest('.cd')!.querySelectorAll('.it')
  expect(rows[0]).toHaveTextContent('09:00 Утренняя задача')
  expect(rows[1]).toHaveTextContent('13:00 Дневная встреча')
  await navigate('calendar')
  expect(container.querySelector('.s9 .pl')).toHaveTextContent('1 событие')
  await userEvent.click(screen.getByRole('button', { name: 'Неделя' }))
  expect(container.querySelector('.s9 .pl')).toHaveTextContent('1 событие')
  await userEvent.click(screen.getByRole('button', { name: 'Вперёд' }))
  expect(container.querySelector('.s9 .pl')).toHaveTextContent('0 событий')
})
it('labels the focus header action according to the current timer state', async () => {
  window.history.replaceState({}, '', '/#productivity')
  mount()
  await userEvent.click(await screen.findByRole('button', { name: /Начать фокус/ }))
  await userEvent.click(screen.getByRole('button', { name: /Приостановить фокус/ }))
  expect(screen.getByRole('button', { name: /Начать фокус|Продолжить фокус/ })).toBeVisible()
})
it('persists each palette and reduced motion per account and submits each theme to settings', async () => {
  window.history.replaceState({}, '', '/#profile')
  const app = mount()
  await screen.findByRole('heading', { name: 'Профиль' })
  for (const p of Object.values(palettes)) {
    await userEvent.click(screen.getByRole('button', { name: p.n }))
    expect(document.documentElement.style.getPropertyValue('--lime')).toBe(p.lime)
  }
  await userEvent.click(screen.getByLabelText('Уменьшить анимации'))
  expect(document.body).toHaveClass('rm')
  for (const theme of ['dark', 'system', 'light']) {
    await userEvent.click(screen.getByLabelText('Тёмная тема'))
    await userEvent.selectOptions(screen.getByLabelText('Тема'), theme)
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Сохранить' }))
    await waitFor(() => expect(settings.theme).toBe(theme))
  }
  app.unmount()
  mount()
  await screen.findByRole('heading', { name: 'Профиль' })
  expect(screen.getByLabelText('Лимон')).toHaveAttribute('aria-pressed', 'true')
  expect(document.body).toHaveClass('rm')
})
it('retains the running timer between productivity and home and posts completed minutes', async () => {
  window.history.replaceState({}, '', '/#productivity')
  mount()
  await screen.findByRole('heading', { name: 'Продуктивность' })
  vi.useFakeTimers()
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /▶ Старт/ }))
  })
  await act(async () => {
    vi.advanceTimersByTime(30500)
  })
  await act(async () => fireEvent.click(screen.getByRole('button', { name: /Пауза/ })))
  await act(async () => { vi.advanceTimersByTime(90000) })
  expect(screen.getByText('24:30')).toBeVisible()
  await act(async () => fireEvent.click(screen.getByRole('button', { name: /▶ Старт/ })))
  await act(async () => {
    vi.advanceTimersByTime(29700)
  })
  expect(screen.getByText('24:00')).toBeVisible()
  await navigate('home')
  expect(screen.getByText('24:00')).toBeVisible()
  await navigate('productivity')
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))
  })
  expect(
    vi
      .mocked(fetch)
      .mock.calls.some(
        ([url, options]) =>
          String(url).endsWith('/focus-sessions') &&
          options?.method === 'POST' &&
          JSON.parse(String(options.body)).minutes === 1,
      ),
  ).toBe(true)
  expect(screen.getByText('25:00')).toBeVisible()
})
it('restores a single health score and sparse balance snapshots on a fresh mount', async () => {
  window.history.replaceState({}, '', '/#health')
  const first = mount()
  fireEvent.input(await screen.findByRole('slider', { name: 'Сон' }), { target: { value: '8' } })
  await waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([url, opts]) =>
    String(url).endsWith('/manual-health') && opts?.method === 'PUT')).toBe(true))
  first.unmount()
  const second = mount()
  expect(await screen.findByText('8/10')).toBeVisible()
  expect(screen.getAllByRole('slider').filter(s => s.getAttribute('aria-valuetext') === 'Не заполнено')).toHaveLength(7)
  await navigate('balance')
  fireEvent.input(screen.getByRole('slider', { name: 'Карьера' }), { target: { value: '8' } })
  await userEvent.click(screen.getByText('Сохранить оценки'))
  expect(await screen.findByText('1 из 8 сфер')).toBeVisible()
  fireEvent.input(screen.getByRole('slider', { name: 'Отдых' }), { target: { value: '4' } })
  await userEvent.click(screen.getByText('Сохранить оценки'))
  expect(await screen.findByText('2 из 8 сфер')).toBeVisible()
  second.unmount()
  mount()
  expect(await screen.findByText('среднее 6.0')).toBeVisible()
  expect(screen.getByText('среднее 8.0')).toBeVisible()
})
it('uses the profile date near midnight for the calendar and habit tracker', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-13T21:30:00Z'))
  const records: Records = {
    tasks: [],
    habits: [],
    goals: [],
    events: [],
    health: null, moves: [],
    sessions: [],
    bh: [],
    settings,
    notifications: { unread: 0, items: [] },
    recommendation: null,
  }
  const model = makeViewModel(
    records,
    user,
    defaults,
    new Date(),
    '2026-12-14',
    'all',
    'pr',
    { tot: 1500, rem: 1500, run: false, task: '' },
    null,
    {},
  )
  expect(model.today()).toBe('2026-12-14')
  expect(model.weekDates[0]).toBe('2026-12-14')
})
