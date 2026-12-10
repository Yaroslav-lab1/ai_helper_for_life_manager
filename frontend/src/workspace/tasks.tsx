import type { ViewModel } from './model'
import { head, stat } from './widgets'
import { dateLabel } from './dates'
export function TasksView({ model }: { model: ViewModel }) {
  const { data, today, filter, sort } = model
  const t = today(),
    A = data.tasks,
    dn = A.filter((x) => x.done).length,
    od = A.filter((x) => !x.done && x.date && x.date < t).length,
    l = A.filter((x) => filter === 'all' || (filter === 'open' ? !x.done : x.done)).sort(
      (a, b) =>
        a.done - b.done ||
        (sort === 'pr'
          ? b.pr - a.pr || a.date.localeCompare(b.date)
          : a.date.localeCompare(b.date) || b.pr - a.pr),
    ),
    pc = ['', 'lo', 'mid', 'hi'],
    pn = ['', 'Низкий приоритет', 'Средний приоритет', 'Высокий приоритет'],
    top = A.filter((x) => !x.done && x.date && x.date <= t)
      .sort((a, b) => b.pr - a.pr)
      .slice(0, 3)
  return (
    <>
      {head(
        'tasks',
        'Задачи',
        'Сфокусируйся на главном и доводи начатое до результата.',
        <button className="btn p" data-a="nt">
          + Новая задача
        </button>,
      )}
      <div className="g4" style={{ marginBottom: '16px' }}>
        {stat('Всего', A.length, 'задач в системе')}
        {stat('Выполнено', dn, 'завершено')}
        {stat('В работе', A.length - dn, 'активных задач')}
        {stat('Просрочено', od, 'требуют внимания')}
      </div>{' '}
      <div className="g">
        <div className="cd s8">
          <div className="rw" style={{ marginBottom: '8px', flexWrap: 'wrap' }}>
            <div
              className="seg"
              style={{
                boxShadow: 'none',
                background: 'var(--tint)',
              }}
            >
              {[
                ['all', 'Все'],
                ['open', 'Открытые'],
                ['done', 'Готово'],
              ].map((f) => (
                <button key={f[0]} className={filter === f[0] ? 'on' : ''} data-a="tf" data-x={f[0]}>
                  {f[1]}
                </button>
              ))}
            </div>
            <button className="btn sm" data-a="so">
              ⇅ Сортировка: {sort === 'pr' ? 'приоритет' : 'дата'}
            </button>
          </div>
          {l.length ? (
            l.map((x) => {
              const g = data.goals.find((q) => q.id === x.goal)
              return (
                <div key={x.id} className={'it ' + (x.done ? 'dn' : '')}>
                  <button
                    className={'ck' + (x.done ? ' on' : '')}
                    data-a="tt"
                    data-x={x.id}
                    aria-label="Отметить"
                  >
                    ✓
                  </button>
                  <div className="f">
                    <b>{x.t}</b>
                    <br />
                    <span className={'pl ' + pc[x.pr]}>{pn[x.pr]}</span>{' '}
                    <small>
                      {dateLabel(x.date, model.today())}
                      {x.date && x.date < t && !x.done ? (
                        <>
                          {' '}
                          · <span className="warn">просрочено</span>
                        </>
                      ) : (
                        ''
                      )}{' '}
                      · {x.cat}
                      {g ? ' · ◎ ' + g.t : ''}
                    </small>
                  </div>
                  <button className="ic sm" data-a="tmv" data-x={x.id} title="Перенести задачу">↗</button>
                  <button className="ic sm" data-a="dt" data-x={x.id} title="Удалить">
                    ×
                  </button>
                </div>
              )
            })
          ) : (
            <div className="em">
              Задач нет
              <br />
              <button className="btn p" data-a="nt">
                + Новая задача
              </button>
            </div>
          )}
        </div>{' '}
        <div className="cd s4">
          <div className="rw">
            <h3 style={{ fontSize: '16px' }}>Приоритет на сегодня</h3>
            <span className="pl">{top.length} фокуса</span>
          </div>
          {top.length ? (
            top.map((x, i) => (
              <div
                key={x.id}
                className="it"
                style={{
                  borderLeft: '3px solid ' + (i ? '#ddd' : 'var(--lime2)'),
                  paddingLeft: '12px',
                  margin: '10px 0',
                  borderBottom: '0',
                }}
              >
                <small>0{i + 1}</small>
                <div className="f">
                  <b>{x.t}</b>
                </div>
              </div>
            ))
          ) : (
            <div className="em">Нет открытых задач</div>
          )}
          <div
            className="lm"
            style={{
              borderRadius: '14px',
              padding: '14px',
              marginTop: '16px',
              fontSize: '13px',
              fontWeight: '600',
            }}
          >
            Большую задачу можно разбить на небольшие действия и связать с целью или календарным блоком.
          </div>
        </div>
      </div>
    </>
  )
}
