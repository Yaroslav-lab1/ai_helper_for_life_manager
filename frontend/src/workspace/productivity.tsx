import type { CSSProperties } from 'react'
import type { ViewModel } from './model'
import { head, count, stat } from './widgets'
import { days, categories, dateLabel, formatTime } from './dates'
export function ProductivityView({ model }: { model: ViewModel }) {
  const { data, weekDates, focusMinutes, timer } = model
  const weekDays = weekDates,
    fw = weekDays.map(focusMinutes),
    ft = fw.reduce((a, b) => a + b, 0),
    A = data.tasks,
    ss = data.sessions.filter((x) => weekDays.includes(x.date)),
    mx = Math.max(...fw, 1)
  return (
    <>
      {head(
        'productivity',
        'Продуктивность',
        'Понимай, куда уходит время, и планируй нагрузку реалистично.',
        <>
          <a className="btn" href="#tasks">
            Задачи
          </a>
          <button className="btn p" data-a="ts">
            {timer.run ? '❚❚ Приостановить фокус' : timer.rem < timer.tot ? '▶ Продолжить фокус' : '▶ Начать фокус'}
          </button>
        </>,
      )}
      <div className="g4" style={{ marginBottom: '16px' }}>
        {stat('Фокус-время', ft, 'за текущую неделю', ' мин')}
        {stat(
          'Выполнение',
          A.length ? Math.round((A.filter((x) => x.done).length / A.length) * 100) : '—',
          'доля закрытых задач',
          A.length ? '%' : '',
        )}
        {stat('Сессии', ss.length, 'завершено')}
        {stat('Переносы', data.moves.length, 'операций переноса за всё время')}
      </div>{' '}
      <div className="g">
        <div
          className="cd s7 dk"
          style={{
            background:
              'radial-gradient(circle at 80% 10%,#ffffff22,transparent 40%),radial-gradient(circle at 30% 120%,color-mix(in srgb,var(--lime) 14%,transparent),transparent 50%),var(--dk)',
          }}
        >
          <div className="rw">
            <div>
              <h3>Фокус-таймер</h3>
              <small>Сессия без отвлечений</small>
            </div>
            <span className="pl dk" style={{ border: '1px solid #fff4' }}>
              POMODORO
            </span>
          </div>
          <div className="tm" style={{ fontSize: 'clamp(56px,7vw,88px)' }}>
            {formatTime(timer.rem)}
          </div>
          <div className="pr">
            <i
              style={
                {
                  '--w': ((timer.tot - timer.rem) / timer.tot) * 100 + '%',
                } as CSSProperties
              }
            />
          </div>
          <div className="ac" style={{ margin: '20px 0' }}>
            <button className="btn p" data-a="ts">
              {timer.run ? '❚❚ Пауза' : '▶ Старт'}
            </button>
            <button className="btn" data-a="tr">
              ■ Сбросить
            </button>
            <button className="btn" data-a="tdc" disabled={timer.run}>
              {timer.tot / 60} минут ›
            </button>
            <button className="btn" data-a="tf">
              Сохранить
            </button>
          </div>
          <small>
            {timer.task ? 'Задача: ' + data.tasks.find((x) => x.id === timer.task)?.t : 'Без задачи'} ·{' '}
            <a href="#" data-a="lt">
              выбрать
            </a>
          </small>
          <div className="lab" style={{ marginTop: '18px' }}>
            Последние сессии
          </div>
          {data.sessions.length ? (
            data.sessions
              .slice(-3)
              .reverse()
              .map((x, index) => (
                <div key={index} className="it" style={{ borderColor: '#ffffff22' }}>
                  <span>{dateLabel(x.date, model.today())}</span>
                  <span className="f">
                    {
                      (
                        data.tasks.find((q) => q.id === x.task) || {
                          t: 'без задачи',
                        }
                      ).t
                    }
                  </span>
                  <b>{x.min} мин</b>
                </div>
              ))
          ) : (
            <small>Завершённых сессий пока нет.</small>
          )}
        </div>{' '}
        <div className="cd s5">
          <div className="rw">
            <h3>Фокус по дням</h3>
            <span className="pl">7 дней</span>
          </div>
          <div
            style={{
              display: 'flex',
              gap: '10px',
              height: '170px',
              alignItems: 'flex-end',
              margin: '20px 0 8px',
            }}
          >
            {fw.map((v, i) => (
              <div
                key={i}
                title={days[i] + ": " + v + " мин"}
                style={{
                  flex: '1',
                  textAlign: 'center',
                  fontSize: '11px',
                  fontWeight: '700',
                  color: 'var(--mut)',
                }}
              >
                <div
                  style={{
                    height: (v ? 24 + (v / mx) * 120 : 6) + 'px',
                    borderRadius: '99px',
                    background: v ? 'var(--lime)' : 'var(--ln)',
                    marginBottom: '8px',
                    transformOrigin: 'bottom',
                    animation: 'grow .9s ' + i * 70 + 'ms both',
                  }}
                />
                {days[i]}
              </div>
            ))}
          </div>
          <div
            className="lm"
            style={{
              borderRadius: '14px',
              padding: '12px',
              fontSize: '12px',
              fontWeight: '600',
            }}
          >
            Аналитика строится только по тем сессиям, которые вы сохранили. Пустые дни — это отсутствие
            данных, а не прогноз.
          </div>
        </div>{' '}
        <div className="cd s12">
          <div className="rw">
            <h3>Распределение внимания</h3>
            <small>по данным задач</small>
          </div>
          <div className="g4" style={{ marginTop: '14px' }}>
            {categories.map((c) => (
              <div key={c} className="tile">
                <div className="lab">{c}</div>
                <b style={{ fontSize: '34px' }}>{count(A.filter((x) => x.cat === c).length)}</b>
                <small>задач</small>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}
