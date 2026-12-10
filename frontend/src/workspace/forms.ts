import { api } from '../lib/api'
import { categories, colors, clockTime, parseDay, addDays, isoDay, toMinutes } from './dates'
import type { DialogSpec, FormValues, Field } from './Dialog'
import type { ViewModel } from './model'
export const write = (path: string, method: string, body?: unknown) =>
  api(path, { method, body: body === undefined ? undefined : JSON.stringify(body) })
export function eventTimes(date: string, time: string, duration: number) {
  const end = toMinutes(time) + duration
  return {
    start_at: date + 'T' + time + ':00',
    end_at: isoDay(addDays(parseDay(date), Math.floor(end / 1440))) + 'T' + clockTime(end) + ':00',
  }
}
export function creationForm(
  action: string,
  model: ViewModel,
  complete: () => void,
  id?: string,
): DialogSpec | undefined {
  const title: Field = { name: 'title', label: 'Название', required: true, maxLength: 240 }
  const category: Field = { name: 'category', label: 'Категория', options: categories.map((c) => [c, c]) }
  const goal: Field = {
    name: 'goal',
    label: 'Цель',
    options: [['', '— без цели —'], ...model.data.goals.map((g) => [g.id, g.t] as [string, string])],
  }
  const form = (
    title: string,
    fields: Field[],
    submit: string,
    path: string,
    body: (f: FormValues) => unknown,
  ) => ({
    title,
    fields,
    submit,
    onSubmit: async (f: FormValues) => {
      await write(path, 'POST', body(f))
      complete()
    },
  })
  switch (action) {
    case 'nt':
      return form(
        'Новая задача',
        [
          title,
          { name: 'date', label: 'Дата', type: 'date', value: model.today() },
          {
            name: 'priority',
            label: 'Приоритет',
            value: 'medium',
            options: [
              ['low', 'Низкий'],
              ['medium', 'Средний'],
              ['high', 'Высокий'],
            ],
          },
          category,
          goal,
        ],
        'Добавить',
        '/tasks',
        (f) => ({
          title: f.title.trim(),
          due_at: f.date ? f.date + 'T12:00:00' : null,
          priority: f.priority,
          project: f.category,
          goal_id: Number(f.goal) || null,
        }),
      )
    case 'ne':
      return form(
        'Новое событие',
        [
          { ...title, maxLength: 200 },
          { name: 'date', label: 'Дата', type: 'date', value: model.selectedDate, required: true },
          { name: 'time', label: 'Начало', type: 'time', value: '10:00', required: true },
          {
            name: 'duration',
            label: 'Длительность, мин',
            type: 'number',
            min: 5,
            max: 600,
            value: 60,
            required: true,
          },
          { ...category, label: 'Календарь' },
          { name: 'repeat', label: 'Повторять', options: [['', 'Без повторения'], ['DAILY', 'Ежедневно'], ['WEEKLY', 'Еженедельно']] },
          { name: 'count', label: 'Количество событий в серии', type: 'number', min: 1, max: 5000 },
        ],
        'Создать',
        '/events',
        (f) => ({
          title: f.title.trim(),
          ...eventTimes(f.date, f.time, Number(f.duration)),
          category: f.category,
          recurrence_rule: f.repeat ? 'FREQ=' + f.repeat + (f.count ? ';COUNT=' + f.count : '') : null,
          color: colors[f.category] === '#666' ? '#666666' : colors[f.category],
        }),
      )
    case 'ng':
      return form(
        'Новая цель',
        [
          title,
          { name: 'description', label: 'Желаемый результат и мотивация' },
          { name: 'due', label: 'Срок', type: 'date' },
          { name: 'steps', label: 'Этапы (каждый с новой строки)', type: 'textarea' },
        ],
        'Создать',
        '/goals',
        (f) => ({
          title: f.title.trim(),
          description: f.description,
          target_date: f.due || null,
          manual_steps: f.steps
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean)
            .map((title) => ({ title })),
        }),
      )
    case 'nh':
      return form('Новая привычка', [{ ...title, maxLength: 160 }, goal], 'Добавить', '/habits', (f) => ({
        title: f.title.trim(),
        goal_id: Number(f.goal) || null,
      }))
    case 'ast':
      return form('Новый этап', [title], 'Добавить', '/goals/' + id + '/steps', (f) => ({
        title: f.title.trim(),
      }))
  }
}
