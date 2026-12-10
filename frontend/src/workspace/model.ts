import { api } from '../lib/api'
import { calendarDateInTimeZone, dateTimeLocalValue } from '../lib/datetime'
import type {
  Balance,
  EventItem,
  Goal,
  Habit,
  Settings,
  Task,
  User,
  CalendarView,
  NotificationSummary,
} from '../types'
import { addDays, balanceAxes, balanceKeys, isoDay, parseDay, week } from './dates'

export type ScoreMap = Record<string, number>
export type HealthScores = { v: ScoreMap; ts: string }
export type FocusSession = { date: string; min: number; task: string }
export type Preferences = {
  pal: string
  rm: boolean
  weekly: boolean
  peak: string
  dip: string
  cv: CalendarView
  ct: boolean
  cals: Record<string, number>
}
export const defaults: Preferences = {
  pal: 'lime',
  rm: false,
  weekly: true,
  peak: '10:00–12:00',
  dip: '14:00–16:00',
  cv: 'month',
  ct: true,
  cals: {},
}
export function readPreferences(id: number): Preferences {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem('axel.workspace.' + id) || '{}') }
  } catch {
    return { ...defaults }
  }
}
export type Timer = { tot: number; rem: number; run: boolean; task: string }
export type AgendaItem = {
  id: string
  t: string
  c: string
  k: 'e' | 't'
  done?: number
  time?: string
  dur?: number
}
type CheckedHabit = Habit & { checkins: { checkin_date: string }[] }
export async function fetchRecords(timezone: string, month: Date, signal?: AbortSignal) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const start = addDays(first, -7),
    end = addDays(first, 48)
  const options = { signal }
  const [tasks, events, goals, habits, history, settings, notifications, focus, dashboard, health, moves] =
    await Promise.all([
      api<(Task & { goal_id?: number })[]>('/tasks', options),
      api<EventItem[]>(
        '/events?start=' + isoDay(start) + 'T00:00:00&end=' + isoDay(end) + 'T00:00:00',
        options,
      ),
      api<Goal[]>('/goals', options),
      api<CheckedHabit[]>('/habits', options),
      api<Balance[]>('/balance', options),
      api<Settings>('/settings', options),
      api<NotificationSummary>('/notifications', options),
      api<{ minutes: number; session_date: string; task_id: number | null }[]>('/focus-sessions', options),
      api<{ recommendation?: { body: string } | null }>('/dashboard', options),
      api<HealthScores | null>('/manual-health', options),
      api<{ changed_at: string }[]>('/tasks/reschedules', options),
    ])
  const categoryNames: Record<string, string> = {
    work: 'Работа',
    health: 'Здоровье',
    personal: 'Личное',
    learning: 'Обучение',
    study: 'Обучение',
  }
  return {
    health,
    moves,
    tasks: tasks
      .filter((t) => t.status !== 'cancelled')
      .map((t) => ({
        id: String(t.id),
        t: t.title,
        pr: { low: 1, medium: 2, high: 3, urgent: 3 }[t.priority],
        done: Number(t.status === 'done'),
        date: t.due_at ? calendarDateInTimeZone(timezone, new Date(t.due_at)) : '',
        dueTime: t.due_at ? dateTimeLocalValue(new Date(t.due_at), timezone).slice(11) : '12:00',
        cat: categoryNames[t.project || ''] || t.project || 'Личное',
        goal: t.goal_id ? String(t.goal_id) : '',
      })),
    events: events.map((e) => {
      const local = dateTimeLocalValue(new Date(e.start_at), timezone)
      return {
        id: String(e.occurrence_id || e.id),
        series: e.series_id || e.id,
        originalStart: e.original_start || e.start_at,
        recurring: !!e.recurrence_rule || !!e.is_occurrence,
        t: e.title,
        date: local.slice(0, 10),
        time: local.slice(11, 16),
        dur: Math.round((Date.parse(e.end_at) - Date.parse(e.start_at)) / 60000),
        cat: categoryNames[e.category] || e.category,
      }
    }),
    goals: goals
      .filter((g) => g.status !== 'cancelled')
      .map((g) => ({
        id: String(g.id),
        t: g.title,
        why: g.description,
        due: g.target_date,
        progress: g.progress,
        stages: g.steps.map((s) => ({ id: s.id, t: s.title, done: s.is_completed })),
      })),
    habits: habits.map((h) => ({
      id: String(h.id),
      t: h.title,
      days: Object.fromEntries(h.checkins.map((c) => [c.checkin_date, true])),
      streak: h.current_streak,
      best: h.best_streak,
    })),
    bh: history
      .map((s) => ({
        d: s.assessment_date,
        v: Object.fromEntries(balanceKeys.flatMap((key, i) => s[key] == null ? [] : [[balanceAxes[i], s[key]]])) as ScoreMap,
      }))
      .reverse(),
    sessions: focus.map((s) => ({
      date: s.session_date,
      min: s.minutes,
      task: s.task_id ? String(s.task_id) : '',
    })),
    settings,
    notifications,
    recommendation: dashboard.recommendation,
  }
}
export type Records = Awaited<ReturnType<typeof fetchRecords>>
type GoalItem = Records['goals'][number]
export function makeViewModel(
  records: Records,
  user: User,
  preferences: Preferences,
  month: Date,
  selectedDate: string,
  filter: string,
  sort: string,
  timer: Timer,
  health: { v: ScoreMap; ts: string } | null,
  balance: ScoreMap,
) {
  const data = { ...preferences, ...records, name: user.name, health, balance }
  const now = dateTimeLocalValue(new Date(), user.timezone)
  const today = () => now.slice(0, 10)
  const groupedItems = (date: string): AgendaItem[] => {
    const calendar = records.events
      .filter((e) => e.date === date && data.cals[e.cat] !== 0)
      .map((e) => ({ ...e, k: 'e' as const, c: e.cat }))
    const tasks = data.ct
      ? records.tasks
          .filter((t) => t.date === date && data.cals[t.cat] !== 0)
          .map((t) => ({ ...t, k: 't' as const, c: t.cat }))
      : []
    return [...calendar, ...tasks].sort((a, b) =>
      ('time' in a ? a.time : '99').localeCompare('time' in b ? b.time : '99'),
    )
  }
  const goalItems = (g: GoalItem) => {
    const ts = data.tasks.filter((t) => t.goal === g.id)
    return {
      ts,
      n: g.stages.length + ts.length,
      d: g.stages.filter((s) => s.done).length + ts.filter((t) => t.done).length,
    }
  }
  return {
    data,
    today,
    hour: Number(now.slice(11, 13)),
    weekDates: week(parseDay(today())),
    selectedDate,
    month,
    filter,
    sort,
    timer,
    groupedItems,
    goalItems,
    goalProgress: (g: GoalItem) =>
      goalItems(g).n ? Math.round((goalItems(g).d / goalItems(g).n) * 100) : g.progress || null,
    focusMinutes: (date: string) =>
      data.sessions.filter((s) => s.date === date).reduce((a, s) => a + s.min, 0),
    doneCount: (date: string) => records.tasks.filter((t) => t.date === date && t.done).length,
    insight: () => ({ h: records.recommendation?.body || 'Пока нет персональной рекомендации.' }),
  }
}
export type ViewModel = ReturnType<typeof makeViewModel>
