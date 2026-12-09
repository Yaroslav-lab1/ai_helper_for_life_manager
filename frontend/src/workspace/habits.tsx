import type { ViewModel } from './model'
import { head, count } from './widgets'
import { days, plural } from './dates'
export function HabitsView({ model }: { model: ViewModel }) {
  const { data, today, weekDates } = model
  const weekDays = weekDates,
    t = today(),
    H = data.habits,
    dn = H.filter((h) => h.days[t]).length,
    bs = H.length ? Math.max(...H.map((h) => h.best)) : '—',
    tot = H.length * 7,
    mk = H.reduce((a, h) => a + weekDays.filter((d) => h.days[d]).length, 0)
  return (
    <>
      {head(
        'habits',
        'Привычки',
        'Маленькие действия, которые формируют устойчивый ритм.',
        <button className="btn p" data-a="nh">
          + Новая привычка
        </button>,
      )}
      <div className="g" style={{ marginBottom: '16px' }}>
        <div className="s4 cd">
          <div className="lab">Сегодня</div>
          <div className="big">
            {count(dn)}
            <small> / {H.length}</small>
          </div>
          <small>выполнено</small>
        </div>
        <div className="s4 cd">
          <div className="lab">Лучшая серия</div>
          <div className="big">
            {count(bs, typeof bs === 'number' ? '' : '')}
            <small>{typeof bs === 'number' ? ' ' + plural(bs, 'день', 'дня', 'дней') : ''}</small>
          </div>
          <small>подряд</small>
        </div>
        <div className="s4 cd">
          <div className="lab">Недельный ритм</div>
          <div className="big">{tot ? count(Math.round((mk / tot) * 100), '%') : '—'}</div>
          <small>выполнение плана</small>
        </div>
      </div>{' '}
      <div className="cd">
        <div className="rw">
          <h3>Трекер недели</h3>
          <span className="pl">ПН — ВС</span>
        </div>
        <small>Отмечай привычку в день выполнения</small>
        <div className="hh" style={{ marginTop: '16px' }}>
          <span className="f">Привычка</span>
          {days.map((d) => (
            <span key={d}>{d}</span>
          ))}
          <span>Серия</span>
        </div>
        {H.length ? (
          H.map((h) => (
            <div key={h.id} className="hr">
              <span className="f">{h.t}</span>
              {weekDays.map((d) => (
                <span key={d}>
                  <button
                    className={'hc' + (h.days[d] ? ' on' : '')}
                    data-a="th"
                    data-x={h.id}
                    data-y={d}
                    aria-label={d}
                  >
                    ✓
                  </button>
                </span>
              ))}
              <span>{h.streak}д</span>
            </div>
          ))
        ) : (
          <div className="em">
            Привычек пока нет
            <br />
            <button className="btn p" data-a="nh">
              + Новая привычка
            </button>
          </div>
        )}
      </div>{' '}
      <div className="g" style={{ marginTop: '16px' }}>
        {H.map((h) => (
          <div key={h.id} className="cd s3" style={{ padding: '18px' }}>
            <span className="pl">
              Серия: {h.streak} {plural(h.streak, 'день', 'дня', 'дней')}
            </span>
            <h3
              style={{
                margin: '14px 0 4px',
                fontSize: '17px',
              }}
            >
              {h.t}
            </h3>
            <small>{weekDays.filter((d) => h.days[d]).length} / 7 отметок на этой неделе</small>{' '}
            <button className="ic sm" data-a="dh" data-x={h.id} style={{ float: 'right' }} title="Удалить">
              ×
            </button>
          </div>
        ))}
      </div>
    </>
  )
}
