import type { ViewModel } from './model'
import { head, rwp, slider } from './widgets'
import { balanceAxes } from './dates'
export function BalanceView({ model }: { model: ViewModel }) {
  const { data } = model
  return (
    <>
      {head(
        'balance',
        'Баланс жизни',
        'Субъективная оценка того, насколько тебя устраивают разные сферы.',
        <button className="btn p" data-a="bs">
          Сохранить оценки
        </button>,
      )}
      <div className="g">
        <div className="cd s7">
          <div className="rw">
            <div>
              <h3>Колесо жизненного баланса</h3>
              <small>Оцени каждую сферу от 1 до 10</small>
            </div>
            <span className="pl">8 сфер</span>
          </div>
          <div id="rd" className="rwrap">
            {rwp(
              balanceAxes,
              balanceAxes.map((k) => data.balance[k] ?? null),
            )}
          </div>
        </div>
        <div className="cd s5">
          <div className="rw">
            <h3>Твои оценки</h3>
            <span className="pl">1–10</span>
          </div>
          {balanceAxes.map((k) => slider(k, data.balance[k], 'bl'))}
          <div
            className="lm"
            style={{
              borderRadius: '12px',
              padding: '10px 14px',
              fontSize: '12px',
              fontWeight: '600',
            }}
          >
            Это не рейтинг и не сравнение с другими. Колесо отражает только твоё собственное восприятие жизни.
          </div>
        </div>{' '}
        <div className="cd s12">
          <div className="lab">История снимков</div>
          {data.bh.length ? (
            data.bh
              .slice(-5)
              .reverse()
              .map((s, index) => {
                const v = Object.values(s.v)
                return (
                  <div key={s.d + index} className="it">
                    <span className="f">{s.d}</span>
                    <b>среднее {(v.reduce((x, y) => x + y, 0) / v.length).toFixed(1)}</b>
                    <span className="pl">{v.length} из 8 сфер</span>
                  </div>
                )
              })
          ) : (
            <div className="em">Снимков пока нет. Нажмите «Сохранить оценки».</div>
          )}
        </div>
      </div>
    </>
  )
}
