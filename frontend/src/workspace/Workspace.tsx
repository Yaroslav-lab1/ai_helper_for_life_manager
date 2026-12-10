import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { api, downloadAccountExport } from '../lib/api'
import { calendarDateInTimeZone, dateTimeLocalValue } from '../lib/datetime'
import type { ThemePreference } from '../lib/theme'
import type { Settings, Subscription, User, EventItem } from '../types'
import { BillingPage } from '../components/BillingPage'
import { ChatPanel } from '../components/ChatPanel'
import { SettingsPage } from '../components/AccountSettings'
import { HomeView } from './home'
import { CalendarView } from './calendar'
import { TasksView } from './tasks'
import { HabitsView } from './habits'
import { GoalsView } from './goals'
import { HealthView } from './health'
import { ProductivityView } from './productivity'
import { BalanceView } from './balance'
import { Profile } from './profile'
import { icons } from './icons'
import { palettes } from './palette'
import { names, type Screen } from './widgets'
import {
  fetchRecords,
  makeViewModel,
  readPreferences,
  type Records,
  type ScoreMap,
  type Preferences,
} from './model'
import { addDays, balanceAxes, balanceKeys, formatTime, isoDay, parseDay } from './dates'
import { Dialog, type DialogSpec } from './Dialog'
import { creationForm, eventTimes, write } from './forms'
import { useFocusTimer } from './timer'

const views = {
  home: HomeView,
  calendar: CalendarView,
  tasks: TasksView,
  habits: HabitsView,
  goals: GoalsView,
  health: HealthView,
  productivity: ProductivityView,
  balance: BalanceView,
}
const screenFromHash = (): Screen => {
  const key = location.hash.slice(1)
  return Object.hasOwn(names, key) ? (key as Screen) : 'home'
}
const firstOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1)
type Props = {
  user: User
  subscription: Subscription | null
  onSubscription: (s: Subscription) => void
  onUser: (u: User) => void
  onTheme: (t: ThemePreference) => void
  logout: () => void
  onRequisites: () => void
}
export default function Workspace({
  user,
  subscription,
  onSubscription,
  onUser,
  onTheme,
  logout,
  onRequisites,
}: Props) {
  const [screen, setScreen] = useState(screenFromHash),
    [prefs, setPrefs] = useState(() => readPreferences(user.id))
  const today = calendarDateInTimeZone(user.timezone),
    [selected, setSelected] = useState(today),
    [month, setMonth] = useState(() => firstOfMonth(parseDay(today)))
  const [data, setData] = useState<Records | null>(null),
    [loadError, setLoadError] = useState(''),
    [revision, setRevision] = useState(0)
  const [filter, setFilter] = useState('all'),
    [sort, setSort] = useState('pr'),
    [dialog, show] = useState<DialogSpec | null>(null),
    [account, setAccount] = useState(false)
  const [health, setHealth] = useState<{ ts: string; v: ScoreMap } | null>(null),
    [scores, setScores] = useState<ScoreMap | null>(null)
  const healthWrites = useRef(Promise.resolve()), healthVersion = useRef(0)
  const [notice, setNotice] = useState(''),
    [noticeId, bumpNotice] = useState(0)
  const toast = (message: string) => {
    setNotice(message)
    bumpNotice((n) => n + 1)
  }
  const refresh = () => setRevision((v) => v + 1)
  const { timer, control, link } = useFocusTimer(refresh, toast)
  const busy = useRef(false),
    container = useRef<HTMLDivElement>(null)
  const fetchMonth = screen === 'calendar' ? isoDay(month) : today.slice(0, 7) + '-01'
  useEffect(() => {
    const controller = new AbortController()
    setLoadError('')
    fetchRecords(user.timezone, parseDay(fetchMonth), controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result)
      })
      .catch((e) => {
        if (!controller.signal.aborted) setLoadError(e.message)
      })
    return () => controller.abort()
  }, [user.id, user.timezone, fetchMonth, revision])
  useEffect(() => {
    const sync = () => {
      setScreen(screenFromHash())
      setAccount(false)
      show(null)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(''), 4500)
    return () => clearTimeout(id)
  }, [noticeId])
  useEffect(() => {
    const root = document.documentElement,
      p = palettes[prefs.pal] || palettes.lime
    for (const [k, v] of Object.entries({
      '--lime': p.lime,
      '--k': p.k,
      '--g2': p.g2,
      '--btn': p.btn || p.lime,
      '--palette-bg': p.bg,
    }))
      root.style.setProperty(k, v)
    document.body.classList.toggle('rm', prefs.rm)
    return () => {
      for (const k of ['--lime', '--k', '--g2', '--btn', '--palette-bg']) root.style.removeProperty(k)
      document.body.classList.remove('rm')
    }
  }, [prefs.pal, prefs.rm])
  useEffect(() => {
    document.title = (timer.run ? formatTime(timer.rem) + ' · ' : '') + names[screen] + ' — AXEL ONE'
    return () => {
      document.title = 'Axel One'
    }
  }, [timer.rem, timer.run, screen])
  useEffect(() => {
    container.current?.querySelectorAll<HTMLElement>('.cd,.pc').forEach((el, i) => {
      el.style.animationDelay = i * 55 + 'ms'
    })
  }, [screen, data, account])
  function preferences(next: Partial<Preferences>) {
    const updated = { ...prefs, ...next }
    localStorage.setItem('axel.workspace.' + user.id, JSON.stringify(updated))
    setPrefs(updated)
  }
  const model = data
    ? makeViewModel(
        data,
        user,
        prefs,
        month,
        selected,
        filter,
        sort,
        timer,
        health ?? data.health,
        scores ?? data.bh.at(-1)?.v ?? {},
      )
    : null
  function saveHealth(axis: string, score: number) {
    const version = ++healthVersion.current
    setHealth((h) => ({ ts: new Date().toISOString(), v: { ...(h ?? data?.health)?.v, [axis]: score } }))
    healthWrites.current = healthWrites.current.then(async () => {
      try {
        const saved = await api<NonNullable<Records['health']>>('/manual-health', {
          method: 'PUT', body: JSON.stringify({ axis, score }), keepalive: true,
        })
        if (version === healthVersion.current) setHealth(saved)
      } catch (error) {
        if (version === healthVersion.current) {
          setHealth(null)
          refresh()
        }
        toast((error as Error).message)
      }
    })
  }
  async function settings(patch: Partial<Settings>) {
    const saved = await api<Settings>('/settings', { method: 'PATCH', body: JSON.stringify(patch) })
    setData((d) => (d ? { ...d, settings: saved } : d))
    onTheme(saved.theme as ThemePreference)
  }
  function selectDate(key: string) {
    setSelected(key)
    setMonth(firstOfMonth(parseDay(key)))
  }
  async function action(key: string, x = '', y = '') {
    if (!model || !data) return
    const form = creationForm(key, model, refresh, x)
    if (form) {
      show(form)
      return
    }
    const goal = data.goals.find((g) => g.id === x),
      task = data.tasks.find((t) => t.id === x),
      event = data.events.find((e) => e.id === x),
      settingsNow = data.settings
    switch (key) {
      case 'qc':
        show({
          title: 'Быстрое создание',
          body: (
            <div className="qk">
              {[
                ['nt', 'Задача'],
                ['ne', 'Событие'],
                ['ng', 'Цель'],
                ['nh', 'Привычка'],
              ].map(([id, t]) => (
                <button type="button" className="btn" key={id} data-a={id}>
                  {t}
                </button>
              ))}
            </div>
          ),
        })
        return
      case 'bell':
        show({
          title: 'Уведомления',
          body: (
            <>
              {data.notifications.items.length ? (
                data.notifications.items.map((n) => (
                  <div className="it" key={n.id}>
                    <div className="f">
                      <b>{n.title}</b>
                      <p>{n.body}</p>
                    </div>
                    {!n.read_at && (
                      <button type="button" className="btn sm" data-a="read" data-x={n.id}>
                        Прочитано
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <p>Новых уведомлений нет.</p>
              )}
            </>
          ),
        })
        return
      case 'read':
        await write('/notifications/' + x + '/read', 'POST')
        show(null)
        break
      case 'tmv':
        if (task) show({
          title: 'Перенести задачу',
          fields: [{ name: 'date', label: 'Новый срок', type: 'date', required: true, value: task.date || today }],
          submit: 'Сохранить',
          onSubmit: async (f) => {
            await write('/tasks/' + task.id, 'PATCH', { due_at: f.date + 'T' + task.dueTime })
            refresh()
          },
        })
        return
      case 'tt':
        if (task) await write('/tasks/' + x, 'PATCH', { status: task.done ? 'todo' : 'done' })
        break
      case 'dt':
      case 'dg':
      case 'dh':
      case 'evd': {
        if (event?.recurring && key === 'evd') {
          toast('Это повторяющееся событие. Удаление одного повторения сервер пока не поддерживает.')
          return
        }
        const path =
          { dt: '/tasks/', dg: '/goals/', dh: '/habits/', evd: '/events/' }[key] +
          (key === 'evd' ? event?.series : x)
        show({
          title: 'Удалить ' + { dt: 'задачу', dg: 'цель', dh: 'привычку', evd: 'событие' }[key] + '?',
          submit: 'Удалить',
          onSubmit: async () => {
            await write(path, 'DELETE')
            refresh()
          },
        })
        return
      }
      case 'evm':
      case 'edit-one':
      case 'edit-series': {
        if (!event) return
        if (event.recurring && key === 'evm') {
          show({ title: 'Изменить время', body: <div className="qk">
            <button type="button" className="btn" data-a="edit-one" data-x={x}>Только это повторение</button>
            <button type="button" className="btn" data-a="edit-series" data-x={x}>Вся серия</button>
          </div> })
          return
        }
        const path = '/events/' + event.series
        let date = event.date, time = event.time, duration = event.dur
        if (key === 'edit-series') {
          const anchor = await api<EventItem>(path)
          const local = dateTimeLocalValue(new Date(anchor.start_at), user.timezone)
          date = local.slice(0, 10)
          time = local.slice(11, 16)
          duration = (Date.parse(anchor.end_at) - Date.parse(anchor.start_at)) / 60000
        }
        show({
          title: key === 'edit-series' ? 'Изменить время всей серии' : 'Изменить время события',
          fields: [
            { name: 'date', label: key === 'edit-series' ? 'Начало серии' : 'Дата', value: date, required: true, type: 'date' },
            { name: 'time', label: 'Начало', value: time, required: true, type: 'time' },
          ],
          submit: 'Сохранить',
          onSubmit: async (f) => {
            const times = eventTimes(f.date, f.time, duration)
            if (key === 'edit-one') await write(path + '/occurrence', 'PUT', { ...times, original_start: event.originalStart })
            else await write(key === 'edit-series' ? path + '?reset_times=true' : path, 'PATCH', times)
            refresh()
          },
        })
        return
      }
      case 'tf':
        if (x) setFilter(x)
        else control('finish')
        return
      case 'so':
        setSort(sort === 'pr' ? 'date' : 'pr')
        return
      case 'gu':
      case 'tst': {
        const step = key === 'gu' ? goal?.stages.find((s) => !s.done) : goal?.stages[Number(y)]
        if (!step) {
          if (goal && !goal.stages.length) show(creationForm('ast', model, refresh, x)!)
          else toast('Все этапы выполнены')
          return
        }
        await write('/goals/' + x + '/steps/' + step.id, 'PATCH', { is_completed: !step.done })
        break
      }
      case 'th':
        if (data.habits.find((h) => h.id === x)?.days[y])
          await write('/habits/' + x + '/checkins/' + y, 'DELETE')
        else await write('/habits/' + x + '/checkins', 'POST', { checkin_date: y })
        break
      case 'day':
        selectDate(x)
        return
      case 'mo':
        setMonth((m) => new Date(m.getFullYear(), m.getMonth() + Number(x), 1))
        return
      case 'cm':
        if (prefs.cv === 'month') setMonth((m) => new Date(m.getFullYear(), m.getMonth() + Number(x), 1))
        else selectDate(isoDay(addDays(parseDay(selected), Number(x) * (prefs.cv === 'week' ? 7 : 1))))
        return
      case 'td0':
        selectDate(today)
        return
      case 'cv':
        if (x === 'day' || x === 'month' || x === 'week') {
          preferences({ cv: x })
          if (x !== 'month') selectDate(selected)
        }
        return
      case 'ft':
        preferences({ ct: !prefs.ct })
        return
      case 'cal':
        preferences({ cals: { ...prefs.cals, [x]: prefs.cals[x] === 0 ? 1 : 0 } })
        return
      case 'ts':
      case 'tr':
      case 'tdc':
        control(key)
        return
      case 'lt':
        show({
          title: 'Связать с задачей',
          fields: [
            {
              name: 'task',
              label: 'Задача',
              value: timer.task,
              options: [
                ['', '— без задачи —'],
                ...data.tasks.filter((t) => !t.done).map((t) => [t.id, t.t] as [string, string]),
              ],
            },
          ],
          submit: 'Выбрать',
          onSubmit: (f) => link(f.task),
        })
        return
      case 'dev':
        show({
          title: 'Подключение устройств',
          body: (
            <p>
              Интеграции с Apple Health / HealthKit и Health Connect находятся в разработке. Ручная оценка
              сохраняется в вашем аккаунте и не передаётся AI.
            </p>
          ),
        })
        return
      case 'bs': {
        const values = model.data.balance
        if (!balanceAxes.some((k) => values[k] != null)) {
          toast('Для сохранения оцените хотя бы одну сферу.')
          return
        }
        await write(
          '/balance',
          'POST',
          Object.fromEntries(balanceKeys.map((k, i) => [k, values[balanceAxes[i]]])),
        )
        toast('Оценки сохранены')
        break
      }
      case 'pe':
        show({
          title: 'Личные данные',
          fields: [
            { name: 'name', label: 'Имя', value: user.name, required: true },
            { name: 'role', label: 'Чем занимаешься', value: user.occupation },
            { name: 'tz', label: 'Часовой пояс', value: user.timezone, required: true },
            {
              name: 'from',
              label: 'Работа с',
              type: 'time',
              value: settingsNow.workday_start,
              required: true,
            },
            { name: 'to', label: 'Работа до', type: 'time', value: settingsNow.workday_end, required: true },
          ],
          submit: 'Сохранить',
          onSubmit: async (f) => {
            const updated = await api<User>('/auth/me', {
              method: 'PATCH',
              body: JSON.stringify({ name: f.name, occupation: f.role, timezone: f.tz }),
            })
            onUser(updated)
            await settings({ workday_start: f.from, workday_end: f.to })
            toast('Сохранено')
          },
        })
        return
      case 'pk':
        show({
          title: 'Ритм работы',
          fields: [
            { name: 'peak', label: 'Пиковое окно', value: prefs.peak, required: true, maxLength: 30 },
            { name: 'dip', label: 'Дневной спад', value: prefs.dip, required: true, maxLength: 30 },
            {
              name: 'hours',
              label: 'Фокус-часов в неделю',
              type: 'number',
              min: 1,
              max: 80,
              value: settingsNow.weekly_focus_hours,
              required: true,
            },
          ],
          submit: 'Сохранить',
          onSubmit: async (f) => {
            await settings({ weekly_focus_hours: Number(f.hours) })
            preferences({ peak: f.peak, dip: f.dip })
            toast('Сохранено')
          },
        })
        return
      case 'sw':
        if (x === 'dark')
          show({
            title: 'Оформление',
            fields: [
              {
                name: 'theme',
                label: 'Тема',
                value: settingsNow.theme,
                options: [
                  ['light', 'Светлая'],
                  ['dark', 'Тёмная'],
                  ['system', 'Системная'],
                ],
              },
            ],
            submit: 'Сохранить',
            onSubmit: (f) => settings({ theme: f.theme }),
          })
        else if (x === 'notif') await settings({ notifications_enabled: !settingsNow.notifications_enabled })
        else if (x === 'rm' || x === 'weekly') preferences({ [x]: !prefs[x] })
        return
      case 'pal':
        if (palettes[x]) {
          preferences({ pal: x })
          toast('Гамма: ' + palettes[x].n)
        }
        return
      case 'sa':
        toast('Настройки сохранены')
        return
      case 'export':
        await downloadAccountExport()
        return
      case 'account':
        setAccount(true)
        return
      case 'logout':
        logout()
        return
      default:
        return
    }
    refresh()
  }
  const actionRef = useRef(action)
  actionRef.current = action
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        show(null)
        setAccount(false)
      } else if (
        e.key.toLowerCase() === 'n' &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !(
          e.target instanceof HTMLElement &&
          e.target.closest('input,textarea,select,[contenteditable=true],dialog')
        ) &&
        !document.querySelector('[role=dialog],dialog')
      ) {
        e.preventDefault()
        void actionRef.current('nt')
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [])
  const click = async (e: MouseEvent) => {
    const b = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-a]') : null
    if (!b || b.tagName === 'INPUT' || !b.dataset.a) return
    e.preventDefault()
    if (busy.current) return
    busy.current = true
    try {
      await action(b.dataset.a, b.dataset.x, b.dataset.y)
    } catch (err) {
      toast((err as Error).message)
    } finally {
      busy.current = false
    }
  }
  const avatar = user.name.trim().charAt(0).toUpperCase() || 'A',
    View = screen in views ? views[screen as keyof typeof views] : null
  return (
    <div
      onClick={click}
      onInput={(e) => {
        const t = e.target
        if (!(t instanceof HTMLInputElement) || !t.dataset.x) return
        const key = t.dataset.x
        if (t.dataset.a === 'hs')
          saveHealth(key, Number(t.value))
        if (t.dataset.a === 'bl') setScores({ ...model?.data.balance, [key]: Number(t.value) })
      }}
    >
      <nav className="sb" aria-label="Навигация">
        <a className="lg" href="#home" title="AXEL ONE">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {icons.star}
          </svg>
          <span>AXEL ONE</span>
        </a>
        {(Object.keys(icons) as (keyof typeof icons)[])
          .filter((k) => k !== 'star')
          .map((k) => (
            <a
              key={k}
              className={screen === k ? 'on' : ''}
              aria-current={screen === k ? 'page' : undefined}
              href={'#' + k}
              title={names[k]}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {icons[k]}
              </svg>
              <span>{names[k]}</span>
            </a>
          ))}
        <a className={'av' + (screen === 'profile' ? ' on' : '')} href="#profile" title="Профиль и настройки">
          <b>{avatar}</b>
          <span>Профиль и настройки</span>
        </a>
      </nav>
      <main>
        <div className="top">
          <span className="ey">Personal workspace</span>
          <span className="pl dt" style={{ padding: '10px 18px', fontSize: 13, background: 'var(--card)' }}>
            {parseDay(today).toLocaleDateString('ru-RU', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            })}
          </span>
          <button className="btn p" disabled={!model} data-a="qc">
            + Создать
          </button>
          <button
            className={
              'ic' + (data?.settings.notifications_enabled && data.notifications.unread ? ' nb' : '')
            }
            aria-label="Уведомления"
            disabled={!model}
            data-a="bell"
          >
            🔔
          </button>
          <a className="ic gr" href="#profile" aria-label="Настройки">
            ⚙
          </a>
          <a
            className="ic"
            href="#profile"
            aria-label="Профиль"
            style={{ background: 'var(--act)', color: '#1e1e1e', fontWeight: 800, fontSize: 14 }}
          >
            {avatar}
          </a>
        </div>
        <div id="v" key={screen} ref={container}>
          {screen === 'plans' ? (
            <BillingPage subscription={subscription} onSubscription={onSubscription} />
          ) : loadError ? (
            <div className="cd" role="alert">
              {loadError}{' '}
              <button className="btn" onClick={refresh}>
                Повторить
              </button>
            </div>
          ) : !model ? (
            <div className="cd" role="status">
              Загружаем данные…
            </div>
          ) : View ? (
            <View model={model} />
          ) : screen === 'assistant' ? (
            <ChatPanel
              goalPlanning={Boolean(subscription?.entitlements.includes('smart_goal_planning'))}
              allowed={Boolean(subscription?.entitlements.includes('ai_assistant'))}
              counts={[
                model.data.tasks.length,
                model.data.events.length,
                model.data.goals.length,
                model.data.habits.length,
                model.data.sessions.length,
              ]}
              onClose={() => (location.hash = 'home')}
              onChanged={refresh}
            />
          ) : account ? (
            <>
              <div className="ac">
                <button
                  className="btn"
                  onClick={() => {
                    setAccount(false)
                    refresh()
                  }}
                >
                  ← Профиль
                </button>
                <button className="btn" onClick={onRequisites}>
                  Контакты и реквизиты
                </button>
              </div>
              <SettingsPage
                user={user}
                subscription={subscription}
                onBilling={() => (location.hash = 'plans')}
              />
            </>
          ) : (
            <Profile model={model} user={user} />
          )}
        </div>
      </main>
      {dialog && <Dialog key={dialog.title} spec={dialog} onClose={() => show(null)} />}
      <div className={'toast' + (notice ? ' on' : '')} role="status">
        {notice}
      </div>
    </div>
  )
}
