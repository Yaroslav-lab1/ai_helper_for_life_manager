import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { addDays, colors, days, isoDay, toMinutes } from './dates'
import type { AgendaItem } from './model'
export const names = {
  home: 'Главная',
  calendar: 'Календарь',
  tasks: 'Задачи',
  goals: 'Цели',
  habits: 'Привычки',
  health: 'Здоровье',
  productivity: 'Продуктивность',
  balance: 'Баланс жизни',
  assistant: 'AI-ассистент',
  plans: 'Тарифы',
  profile: 'Профиль и настройки',
}
export type Screen = keyof typeof names
const eyebrow = {
  home: 'Personal workspace',
  calendar: 'Time & planning',
  tasks: 'Execution',
  goals: 'Direction & results',
  habits: 'Consistency',
  health: 'Wellbeing & recovery',
  productivity: 'Focus & performance',
  balance: 'Life satisfaction',
  assistant: 'Your personal operating system',
  plans: 'Plans',
  profile: 'Account & preferences',
}
export function head(id: Screen, title: string, description: string, actions?: ReactNode) {
  return (
    <div className="hd">
      <div>
        <div className="ey">{eyebrow[id]}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="ac">{actions}</div>
    </div>
  )
}
function Counter({ value, suffix }: { value: number; suffix: string }) {
  const [current, set] = useState(value)
  useEffect(() => {
    if (
      !window.requestAnimationFrame ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.body.classList.contains('rm')
    ) {
      set(value)
      return
    }
    const start = performance.now()
    let frame = 0
    function tick(now: number) {
      const fraction = Math.min(1, (now - start) / 900)
      set(Math.round(value * (1 - (1 - fraction) ** 3)))
      if (fraction < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return (
    <span>
      {current}
      {suffix}
    </span>
  )
}
export function count(value: number | string, suffix = '') {
  return typeof value === 'number' ? <Counter value={value} suffix={suffix} /> : value
}
export function stat(label: string, value: number | string, sub: string, suffix = '') {
  return (
    <div className="cd">
      <div className="lab">{label}</div>
      <div className="big">{count(value, suffix)}</div>
      <small>{sub}</small>
    </div>
  )
}
export function itemRow(item: AgendaItem, all: AgendaItem[]) {
  const conflict = all.some(
    (other) =>
      other !== item &&
      item.k === 'e' &&
      other.k === 'e' &&
      item.time &&
      other.time &&
      toMinutes(item.time) < toMinutes(other.time) + (other.dur || 0) &&
      toMinutes(other.time) < toMinutes(item.time) + (item.dur || 0),
  )
  return (
    <div key={item.k + item.id} className={'it ' + (item.done ? 'dn' : '')}>
      {item.k === 't' ? (
        <button
          className={'ck' + (item.done ? ' on' : '')}
          data-a="tt"
          data-x={item.id}
          aria-label="Отметить"
        >
          ✓
        </button>
      ) : (
        <span className="dot" style={{ background: colors[item.c] || '#666' }} />
      )}
      <div className="f">
        {item.time && (
          <>
            <b>{item.time}</b>{' '}
          </>
        )}
        {item.t}
        <br />
        <small>
          {item.k === 't' ? 'Задача' : item.dur + ' мин'} · {item.c}
        </small>
        {conflict && (
          <>
            <br />
            <span className="warn">⚠ Пересекается с другим событием</span>
          </>
        )}
      </div>
      {item.k === 'e' && (
        <>
          <button className="ic sm" data-a="evm" data-x={item.id} title="Изменить время события">
            →
          </button>
          <button className="ic sm" data-a="evd" data-x={item.id} title="Удалить">
            ×
          </button>
        </>
      )}
    </div>
  )
}
export function miniCalendar(
  month: Date,
  selected: string,
  today: string,
  items: (day: string) => AgendaItem[],
) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1),
    offset = (first.getDay() + 6) % 7
  return (
    <div className="mc">
      {days.map((d) => (
        <small key={d}>{d}</small>
      ))}
      {Array.from({ length: 42 }, (_, i) => {
        const d = addDays(first, i - offset),
          key = isoDay(d)
        return (
          <button
            key={key}
            className={[
              d.getMonth() !== month.getMonth() ? 'o' : '',
              key === today ? 't' : '',
              key === selected ? 's' : '',
            ].join(' ')}
            data-a="day"
            data-x={key}
          >
            {d.getDate()}
            {items(key).length > 0 && <i />}
          </button>
        )
      })}
    </div>
  )
}
export function slider(label: string, value: number | undefined, action: string) {
  return (
    <label className="sl" key={label}>
      <span>{label}</span>
      <input
        type="range"
        className={value == null ? 'un' : ''}
        min="1"
        max="10"
        value={value ?? 5}
        onChange={() => {}}
        data-a={action}
        data-x={label}
        aria-label={label}
        aria-valuetext={value == null ? 'Не заполнено' : value + ' из 10'}
        style={{ '--p': (((value ?? 5) - 1) / 9) * 100 + '%' } as CSSProperties}
      />
      <b>{value ?? '—'}</b>
    </label>
  )
}
export function rwp(labels: string[], values: (number | null | undefined)[]) {
  const point = (i: number, scale: number) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / labels.length
    return [150 + Math.cos(angle) * 105 * scale, 150 + Math.sin(angle) * 105 * scale]
  }
  const vertices = values.flatMap((v, i) => (v == null ? [] : [point(i, v / 10)]))
  return (
    <>
      <svg viewBox="-40 0 380 300" className="radar" role="img" aria-label="Колесо">
        {[2, 4, 6, 8, 10].map((k) => (
          <polygon
            key={k}
            className="rg"
            points={labels.map((_, i) => point(i, k / 10).join(',')).join(' ')}
          />
        ))}
        {labels.map((l, i) => (
          <line key={l} className="rg" x1="150" y1="150" x2={point(i, 1)[0]} y2={point(i, 1)[1]} />
        ))}
        {vertices.length > 2 && (
          <polygon className="rp" points={vertices.map((p) => p.join(',')).join(' ')} />
        )}{' '}
        {vertices.map((p, i) => (
          <circle
            key={i}
            cx={p[0]}
            cy={p[1]}
            r="4.5"
            style={{ fill: '#fff', stroke: 'var(--k)', strokeWidth: 2 }}
          />
        ))}
        {labels.map((l, i) => (
          <text
            key={l}
            x={point(i, 1.24)[0]}
            y={point(i, 1.24)[1]}
            textAnchor="middle"
            dominantBaseline="middle"
            className="rl"
          >
            {l}
          </text>
        ))}
      </svg>
      {!vertices.length && (
        <div className="rn">
          Нет данных.
          <br />
          Подвиньте ползунки, чтобы построить колесо.
        </div>
      )}
    </>
  )
}
export function chart(focus: number[], done: number[]) {
  const max = Math.max(...focus, 1),
    peak = Math.max(...done, 1),
    p = done.map((v, i) => [100 * i + 50, 140 - (v / peak) * 105])
  let curve = 'M' + p[0].join(',')
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i],
      b = p[i],
      c = p[i + 1],
      d = p[i + 2] || c
    curve +=
      'C' +
      [
        b[0] + (c[0] - a[0]) / 6,
        b[1] + (c[1] - a[1]) / 6,
        c[0] - (d[0] - b[0]) / 6,
        c[1] - (d[1] - b[1]) / 6,
        ...c,
      ].join(' ')
  }
  return (
    <svg viewBox="0 0 700 185" className="cv" role="img" aria-label="Фокус и динамика недели">
      <defs>
        <linearGradient id="gg" x1="0" x2="1">
          <stop offset="0" stopColor="var(--g2)" />
          <stop offset="1" stopColor="var(--lime)" />
        </linearGradient>
      </defs>
      {focus.map((v, i) => {
        const h = v ? 24 + (v / max) * 110 : 16
        return (
          <Fragment key={i}>
            <rect
              x={100 * i + 33}
              y={150 - h}
              width="34"
              height={h}
              rx="9"
              fill={v ? '#fff' : '#ffffff1f'}
              style={{ animationDelay: i * 70 + 'ms' }}
            ><title>{days[i]}: {v} мин</title></rect>
            <text x={100 * i + 50} y="176">
              {days[i]}
            </text>
          </Fragment>
        )
      })}
      {done.some(Boolean) && <path d={curve} stroke="url(#gg)" pathLength="1" />}
    </svg>
  )
}
