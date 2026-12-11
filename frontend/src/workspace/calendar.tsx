import type { ReactNode } from 'react'
import type { ViewModel } from './model'
import { head, miniCalendar, itemRow } from './widgets'
import { week, days, colors, categories, isoDay, parseDay, dateLabel, clockTime, toMinutes, plural } from './dates'
export function CalendarView({ model }: { model: ViewModel }) {
  const { data, today, selectedDate, month, groupedItems } = model
  const y = month.getFullYear(),
    m = month.getMonth(),
    off = (new Date(y, m, 1).getDay() + 6) % 7,
    v = data.cv,
    sd = groupedItems(selectedDate),
    up = data.events
      .filter((e) => e.date >= today())
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      .slice(0, 3)
  const weekDays = week(parseDay(selectedDate))
  const monthPrefix = isoDay(month).slice(0, 7)
  const eventCount = data.events.filter((event) => {
    if (data.cals[event.cat] === 0) return false
    if (v === 'month') return event.date.startsWith(monthPrefix)
    if (v === 'week') return weekDays.includes(event.date)
    return event.date === selectedDate
  }).length
  let main: ReactNode
  if (v === 'month') {
    main = (
      <div className="cal">
        {days.map((d) => (
          <small key={d}>{d}</small>
        ))}
        {[...Array(42)].map((_, i) => {
          const d = new Date(y, m, 1 - off + i),
            k = isoDay(d),
            it = groupedItems(k)
          return (
            <button
              key={k}
              className={
                'cc' +
                (d.getMonth() !== m ? ' o' : '') +
                (k === today() ? ' t' : '') +
                (k === selectedDate ? ' s' : '')
              }
              data-a="day"
              data-x={k}
              aria-label={
                d.toLocaleDateString('ru-RU', {
                  day: 'numeric',
                  month: 'long',
                }) + (it.length ? ', событий: ' + it.length : '')
              }
            >
              <b>{d.getDate()}</b>
              {it.slice(0, 2).map((q) => (
                <small key={q.k + q.id}>
                  <i
                    style={{
                      background: colors[q.c] || '#666',
                    }}
                  />
                  {q.t}
                </small>
              ))}
              {it.length > 2 ? <small>+{it.length - 2} ещё</small> : ''}
            </button>
          )
        })}
      </div>
    )
  } else if (v === 'week') {
    main = (
      <div className="wk">
        {weekDays.map((k, i) => {
          const it = groupedItems(k)
          return (
            <div key={k} className={k === today() ? 't' : ''}>
              <div className="lab">
                {days[i]} · {+k.slice(8)}
              </div>
              {it.length ? it.map((q) => itemRow(q, it)) : <small>—</small>}
            </div>
          )
        })}
      </div>
    )
  } else
    main = (
      <>
        <div className="lab">
          {parseDay(selectedDate).toLocaleDateString('ru-RU', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
        </div>
        {sd.length ? (
          sd.map((q) => itemRow(q, sd))
        ) : (
          <div className="em">На этот день ничего не запланировано</div>
        )}
      </>
    )
  return (
    <>
      {head(
        'calendar',
        'Календарь',
        'Время — ресурс. Распредели его осознанно.',
        <>
          <button className="btn" data-a="ft">
            {data.ct ? '☑' : '☐'} Задачи в календаре
          </button>
          <div className="seg">
            {[
              ['day', 'День'],
              ['week', 'Неделя'],
              ['month', 'Месяц'],
            ].map((x) => (
              <button key={x[0]} className={v === x[0] ? 'on' : ''} data-a="cv" data-x={x[0]}>
                {x[1]}
              </button>
            ))}
          </div>
          <button className="btn p" data-a="ne">
            + Создать событие
          </button>
        </>,
      )}
      <div className="g">
        <div
          className="s3"
          style={{
            display: 'grid',
            gap: '16px',
            alignContent: 'start',
          }}
        >
          <div className="cd mc-card">
            <div className="rw" style={{ marginBottom: '10px' }}>
              <b style={{ textTransform: 'capitalize' }}>
                {month.toLocaleDateString('ru-RU', {
                  month: 'long',
                  year: 'numeric',
                })}
              </b>
              <span className="ac" style={{ flexWrap: 'nowrap', gap: '6px' }}>
                <button className="ic sm" data-a="mo" data-x="-1" aria-label="Предыдущий месяц">
                  ‹
                </button>
                <button className="ic sm" data-a="mo" data-x="1" aria-label="Следующий месяц">
                  ›
                </button>
              </span>
            </div>
            {miniCalendar(month, selectedDate, today(), groupedItems)}
          </div>
          <div className="cd">
            <div className="lab">Мои календари</div>
            {categories.map((c) => (
              <div key={c} className="it" style={{ padding: '8px 0', border: '0' }}>
                <button className={'ck' + (data.cals[c] === 0 ? '' : ' on')} data-a="cal" data-x={c}>
                  ✓
                </button>
                <span className="dot" style={{ background: colors[c] }} />
                <span className="f">{c}</span>
              </div>
            ))}
          </div>
          <div className="cd">
            <div className="lab">Ближайшие события</div>
            {up.length ? (
              up.map((e) => (
                <div key={e.id} className="it">
                  <span className="dot" style={{ background: colors[e.cat] }} />
                  <div className="f">
                    <b>{e.t}</b>
                    <br />
                    <small>
                      {dateLabel(e.date, model.today())} · {e.time}–{clockTime(toMinutes(e.time) + e.dur)}
                    </small>
                  </div>
                </div>
              ))
            ) : (
              <small>Нет событий</small>
            )}
          </div>
        </div>{' '}
        <div className="cd s9">
          <div className="rw calendar-toolbar" style={{ marginBottom: '14px' }}>
            <button className="btn sm" data-a="td0">
              Сегодня
            </button>
            <div className="ac">
              <button className="ic sm" data-a="cm" data-x="-1" aria-label="Назад">
                ‹
              </button>
              <h3
                style={{
                  textTransform: 'capitalize',
                  textAlign: 'center',
                }}
              >
                {v === 'month'
                  ? month.toLocaleDateString('ru-RU', {
                      month: 'long',
                      year: 'numeric',
                    })
                  : parseDay(selectedDate).toLocaleDateString('ru-RU', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
              </h3>
              <button className="ic sm" data-a="cm" data-x="1" aria-label="Вперёд">
                ›
              </button>
            </div>
            <span className="pl">{eventCount} {plural(eventCount, 'событие', 'события', 'событий')}</span>
          </div>
          {main}
        </div>{' '}
        {v === 'month' ? (
          <div className="cd s12">
            <div className="lab">{dateLabel(selectedDate, model.today())} · выбранный день</div>
            {sd.length ? sd.map((q) => itemRow(q, sd)) : <small>Ничего не запланировано</small>}
          </div>
        ) : (
          ''
        )}
      </div>
    </>
  )
}
