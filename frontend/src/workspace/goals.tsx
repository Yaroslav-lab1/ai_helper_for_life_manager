import type { CSSProperties } from 'react'
import type { ViewModel } from './model'
import { head, count, stat } from './widgets'
import { parseDay } from './dates'
export function GoalsView({ model }: { model: ViewModel }) {
  const { data, today, goalItems, goalProgress } = model
  const A = data.goals,
    av = A.map(goalProgress).filter((x) => x != null),
    op = A.reduce((a, g) => a + g.stages.filter((s) => !s.done).length, 0),
    far = A.filter((g) => g.due)
      .map((g) => Math.ceil((parseDay(g.due!).getTime() - parseDay(today()).getTime()) / 864e5))
      .filter((x) => x > 0)
  return (
    <>
      {head(
        'goals',
        'Цели',
        'От желаемого результата — к понятным действиям и этапам.',
        <button className="btn p" data-a="ng">
          + Новая цель
        </button>,
      )}
      <div className="g4" style={{ marginBottom: '16px' }}>
        {stat('Активные', A.length, 'цели в работе')}
        {stat(
          'Средний прогресс',
          av.length ? Math.round(av.reduce((a, b) => a + b, 0) / av.length) : '—',
          'по активным целям',
          av.length ? '%' : '',
        )}
        {stat('Ближайший этап', op, 'открытых этапов')}
        {stat('Горизонт', far.length ? Math.max(...far) : '—', 'дней планирования')}
      </div>{' '}
      <div className="g">
        {A.length ? (
          A.map((g) => {
            const x = goalItems(g),
              p = goalProgress(g)
            return (
              <div key={g.id} className="cd s6">
                <div className="rw">
                  <h3>{g.t}</h3>
                  <b
                    style={{
                      color: 'var(--acd)',
                      fontSize: '18px',
                    }}
                  >
                    {p == null ? '—' : count(p, '%')}
                  </b>
                </div>
                <p>{g.why || ''}</p>
                {p == null ? (
                  <div className="em">Нет этапов и задач — прогресс не определён</div>
                ) : (
                  <div
                    className="pr"
                    style={{
                      height: '8px',
                      margin: '14px 0',
                    }}
                  >
                    <i style={{ '--w': p + '%' } as CSSProperties} />
                  </div>
                )}
                <div className="rw">
                  <small>
                    {g.due
                      ? 'Целевая дата: ' +
                        parseDay(g.due).toLocaleDateString('ru-RU', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })
                      : 'Без срока'}
                  </small>
                  <button className="btn sm" data-a="gu" data-x={g.id}>
                    Обновить прогресс +
                  </button>
                </div>
                <div
                  style={{
                    margin: '12px 0 4px',
                    borderTop: '1px solid var(--ln)',
                  }}
                >
                  {g.stages.map((s, i) => (
                    <div
                      key={s.id}
                      className="it"
                      style={{
                        padding: '9px 0',
                        border: '0',
                      }}
                    >
                      <button className={'ck' + (s.done ? ' on' : '')} data-a="tst" data-x={g.id} data-y={i}>
                        ✓
                      </button>
                      <span className="f">{s.t}</span>
                    </div>
                  ))}
                  {x.ts.map((q) => (
                    <div
                      key={q.id}
                      className="it"
                      style={{
                        padding: '9px 0',
                        border: '0',
                      }}
                    >
                      <button className={'ck' + (q.done ? ' on' : '')} data-a="tt" data-x={q.id}>
                        ✓
                      </button>
                      <span className="f">{q.t}</span>
                      <span className="pl">задача</span>
                    </div>
                  ))}
                </div>
                <div className="rw">
                  <button className="btn sm" data-a="ast" data-x={g.id}>
                    + Этап
                  </button>
                  <button className="ic sm" data-a="dg" data-x={g.id} title="Удалить">
                    ×
                  </button>
                </div>
              </div>
            )
          })
        ) : (
          <div className="cd s12 em">
            Целей пока нет
            <br />
            <button className="btn p" data-a="ng">
              + Новая цель
            </button>
          </div>
        )}
      </div>
    </>
  )
}
