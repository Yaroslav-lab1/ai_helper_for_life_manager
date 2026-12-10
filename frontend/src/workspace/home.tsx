import type { CSSProperties } from 'react'
import type { ViewModel } from './model'
import { count, chart, itemRow } from './widgets'
import { days, isoDay, addDays, parseDay, formatTime } from './dates'
export function HomeView({ model }: { model: ViewModel }) {
  const {
    data,
    today,
    weekDates,
    groupedItems,
    focusMinutes,
    doneCount,
    goalProgress,
    insight,
    timer,
    hour,
  } = model
  const t = today(),
    tt = data.tasks.filter((x) => x.date === t),
    dn = tt.filter((x) => x.done).length,
    gs = data.goals.map(goalProgress).filter((x) => x != null),
    ga = gs.length ? Math.round(gs.reduce((a, b) => a + b, 0) / gs.length) : null,
    weekDays = weekDates,
    ins = insight(),
    hr = hour,
    ev = groupedItems(t).filter((i) => !i.done),
    fw = weekDays.map(focusMinutes),
    dw = weekDays.map(doneCount),
    act = weekDays.filter((d) => data.habits.some((h) => h.days[d])).length,
    g0 = data.goals[0],
    op = data.goals.reduce((a, g) => a + g.stages.filter((s) => !s.done).length, 0)
  const wp = weekDays.reduce((a, d) => a + data.tasks.filter((x) => x.date === d).length, 0),
    wd = weekDays.reduce((a, d) => a + doneCount(d), 0),
    mini14 = [...Array(14)].map((_, i) => focusMinutes(isoDay(addDays(parseDay(today()), i - 13))))
  const m14 = Math.max(...mini14, 1)
  return (
    <>
      <div className="hd">
        <div>
          <div className="ey">
            {parseDay(today()).toLocaleDateString('ru-RU', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </div>
          <h1>
            {hr < 5 ? 'Доброй ночи' : hr < 12 ? 'Доброе утро' : hr < 18 ? 'Добрый день' : 'Добрый вечер'}
            {data.name ? ', ' + data.name : ''}.<br />
            Твой день, твой ритм.
          </h1>
          <p>Хороший план подстраивается под жизнь, а не наоборот.</p>
        </div>
        <div className="ac">
          <a className="btn" href="#calendar">
            ▦ Открыть календарь
          </a>
          <button className="btn p" data-a="nt">
            + Новая задача
          </button>
        </div>
      </div>{' '}
      <div className="g">
        <div className="cd s3">
          <div className="rw">
            <div className="lab">Задачи сегодня</div>
            <button className="ic sm" data-a="nt">
              +
            </button>
          </div>
          {tt.length ? (
            <>
              <div className="big">
                {count(dn)}
                <small> / {tt.length}</small>
              </div>
              <div className="pr">
                <i style={{ '--w': (dn / tt.length) * 100 + '%' } as CSSProperties} />
              </div>
              <div className="rw" style={{ marginTop: '12px' }}>
                <small>Выполнено</small>
                <b>{Math.round((dn / tt.length) * 100)}%</b>
              </div>
            </>
          ) : (
            <div className="em">Нет задач на сегодня</div>
          )}
        </div>{' '}
        <div className="cd s3">
          <div className="rw">
            <div className="lab">Пик энергии</div>
            <button className="ic sm" data-a="pk">
              ✓
            </button>
          </div>
          <div className="big" style={{ fontSize: '34px' }}>
            {data.peak}
          </div>
          <div className="rw" style={{ marginTop: '34px' }}>
            <small>
              Лучшее окно для фокуса
              <br />
              Сложные задачи — сюда
            </small>
            <b>{+data.peak.slice(0, 2) < 12 ? 'AM' : 'PM'}</b>
          </div>
        </div>{' '}
        <div className="cd s3">
          <div className="rw">
            <div className="lab">Цель недели</div>
            <a className="ic sm" href="#goals">
              ◎
            </a>
          </div>
          {ga != null ? (
            <>
              <div className="big">{count(ga, '%')}</div>
              <div className="pr">
                <i style={{ '--w': ga + '%' } as CSSProperties} />
              </div>
              <div className="rw" style={{ marginTop: '12px' }}>
                <small>{g0.t}</small>
                <b>{op} этап.</b>
              </div>
            </>
          ) : (
            <div className="em">Нет целей с этапами</div>
          )}
        </div>{' '}
        <div className="cd s3 dk beam">
          <div className="rw">
            <div className="lab">AI-инсайт дня</div>
            <span className="pl lm">● Персонально</span>
          </div>
          <div
            style={{
              display: 'flex',
              gap: '3px',
              alignItems: 'flex-end',
              height: '30px',
              margin: '4px 0 10px',
            }}
          >
            {mini14.map((v, index) => (
              <i
                key={index}
                style={{
                  flex: '1',
                  borderRadius: '3px',
                  background: '#ffffff' + (v ? '66' : '18'),
                  height: (v ? 20 + (v / m14) * 80 : 15) + '%',
                }}
              />
            ))}
          </div>
          <p
            style={{
              color: '#ddd',
              fontSize: '13px',
              margin: '0 0 10px',
            }}
          >
            {ins.h}
          </p>
          <a
            href="#assistant"
            style={{
              color: 'var(--lime)',
              fontWeight: '700',
              fontSize: '12px',
            }}
          >
            Обсудить с ассистентом ↗
          </a>
        </div>{' '}
        <div className="cd s8 dk">
          <div className="rw">
            <div>
              <h3>Фокус и энергия</h3>
              <small>Время глубокой работы · текущая неделя · {fw.reduce((sum, minutes) => sum + minutes, 0)} мин</small>
            </div>
            <small>
              ● фокус-время  <span style={{ color: 'var(--lime)' }}>●</span> динамика недели (закрытые задачи)
            </small>
          </div>
          {fw.some((x) => x) || dw.some((x) => x) ? (
            chart(fw, dw)
          ) : (
            <div className="em">Данных за неделю пока нет — запустите фокус-сессию или закройте задачу.</div>
          )}
        </div>{' '}
        <div className="cd s4 lm">
          <div className="rw">
            <h3>История привычек</h3>
            <span className="pl dk">Ритм</span>
          </div>
          <small>Последние 7 дней</small>
          <div className="dr">
            {weekDays.map((d, i) => (
              <div key={d} className="dy">
                {days[i]}
                <b className={data.habits.some((h) => h.days[d]) ? 'f' : ''}>{+d.slice(8)}</b>
              </div>
            ))}
          </div>
          <div className="rw">
            <small>{data.habits.length ? `Активность в ${act} из 7 дней` : 'Привычек пока нет'}</small>
            <a href="#habits" style={{ fontWeight: '800' }}>
              Все привычки ↗
            </a>
          </div>
        </div>{' '}
        <div className="cd s8">
          <div className="rw">
            <div>
              <h3 style={{ fontSize: '26px' }}>Расписание на сегодня</h3>
              <small>Ближайшие блоки и задачи</small>
            </div>
            <a href="#calendar" style={{ fontWeight: '700' }}>
              Полный календарь →
            </a>
          </div>
          {ev.length ? (
            <>
              <div style={{ marginTop: '8px' }}>{ev.map((i) => itemRow(i, ev))}</div>
              {dn ? (
                <p>
                  <small>✓ Уже выполнено сегодня: {dn}</small>
                </p>
              ) : (
                ''
              )}
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: '34px 0' }}>
              <p>
                {dn && dn === tt.length
                  ? 'Все задачи на сегодня выполнены — отличный ритм.'
                  : 'На сегодня нет запланированных событий.'}
              </p>
              <button className="btn" data-a="ne">
                Добавить событие
              </button>
            </div>
          )}
        </div>{' '}
        <div className="cd s4 dk">
          <div className="rw">
            <div>
              <h3>Фокус-сессия</h3>
              <small>Сконцентрируйся на главном</small>
            </div>
            <span className="pl dk" style={{ border: '1px solid #fff4' }}>
              {timer.tot / 60} MIN
            </span>
          </div>
          <div className="tm">{formatTime(timer.rem)}</div>
          <div className="pr">
            <i
              style={
                {
                  '--w': ((timer.tot - timer.rem) / timer.tot) * 100 + '%',
                } as CSSProperties
              }
            />
          </div>
          <div className="rw" style={{ marginTop: '18px' }}>
            <div className="ac">
              <button className="play p" data-a="ts" aria-label="Старт/пауза">
                {timer.run ? '❚❚' : '▶'}
              </button>
              <button className="play" data-a="tr" aria-label="Сброс">
                ■
              </button>
            </div>
            <a href="#" data-a="lt" style={{ color: '#aaa', fontSize: '12px' }}>
              {timer.task ? 'Задача выбрана' : 'Связать с задачей'}
            </a>
          </div>
        </div>{' '}
        {data.weekly ? (
          <div className="cd s12 lm" style={{ padding: '16px 22px' }}>
            <b>Итоги недели:</b> закрыто {wd} из {wp} задач · фокус {fw.reduce((a, b) => a + b, 0)} мин ·
            привычки активны {act} из 7 дней
          </div>
        ) : (
          ''
        )}
      </div>
    </>
  )
}
