export const days = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС']
export const categories = ['Работа', 'Здоровье', 'Личное', 'Обучение']
export const colors: Record<string, string> = {
  Работа: '#D9F261',
  Здоровье: '#8fd8cc',
  Личное: '#666',
  Обучение: '#b5b5b5',
}
export const healthAxes = [
  'Сон',
  'Движение',
  'Тренировки',
  'Восстановление',
  'Питание',
  'Вода',
  'Спокойствие',
  'Самочувствие',
]
export const balanceAxes = [
  'Здоровье',
  'Карьера',
  'Финансы',
  'Отношения',
  'Развитие',
  'Отдых',
  'Окружение',
  'Вклад',
]
export const balanceKeys = [
  'health',
  'career',
  'finance',
  'relationships',
  'growth',
  'recreation',
  'environment',
  'contribution',
] as const
const pad = (n: number) => String(n).padStart(2, '0')
export const isoDay = (d: Date) => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
export const parseDay = (value: string) =>
  new Date(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, Number(value.slice(8, 10)))
export function addDays(d: Date, offset: number) {
  const result = new Date(d)
  result.setDate(result.getDate() + offset)
  return result
}
export function week(d: Date) {
  const monday = addDays(d, -((d.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => isoDay(addDays(monday, i)))
}
export function dateLabel(value: string, today = isoDay(new Date())) {
  return !value
    ? 'Без срока'
    : value === today
      ? 'Сегодня'
      : value === isoDay(addDays(parseDay(today), 1))
        ? 'Завтра'
        : parseDay(value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}
export const clockTime = (m: number) => pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60)
export const formatTime = (s: number) => pad(Math.floor(s / 60)) + ':' + pad(s % 60)
export const toMinutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5))
export function plural(n: number, one: string, few: string, many: string) {
  return n % 100 >= 11 && n % 100 <= 14 ? many : n % 10 === 1 ? one : n % 10 >= 2 && n % 10 <= 4 ? few : many
}
