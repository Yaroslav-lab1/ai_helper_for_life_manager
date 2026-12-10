import type { ViewModel } from './model'
import { head, rwp, slider } from './widgets'
import { healthAxes } from './dates'
export function HealthView({ model }: { model: ViewModel }) {
  const { data } = model
  const h = data.health,
    v = h ? h.v : {},
    g = (k: string) => v[k] ?? null
  return (
    <>
      {head(
        'health',
        'Здоровье',
        'Сон, движение, восстановление и субъективное самочувствие в одном месте.',
        <>
          <button className="btn" data-a="dev">
            ♡ Самочувствие
          </button>
          <button className="btn p" data-a="dev">
            + Подключить устройство
          </button>
        </>,
      )}
      <div
        className="cd lm"
        style={{
          padding: '14px 22px',
          marginBottom: '16px',
          fontSize: '13px',
          fontWeight: '600',
        }}
      >
        Источник данных не подключён. Показатели ниже — ручная самооценка, сохранённая в вашем аккаунте. После
        подключения Apple Health / Health Connect здесь появятся синхронизированные данные. Это не медицинская
        оценка.
      </div>{' '}
      <div className="g">
        <div className="cd s8">
          <div className="rw">
            <div>
              <h3>Колесо здоровья</h3>
              <small>8 измерений посуточного самочувствия</small>
            </div>
            <span className="pl">Ручная оценка</span>
          </div>
          <div id="rd" className="rwrap">
            {rwp(healthAxes, healthAxes.map(g))}
          </div>
          <div className="sg">{healthAxes.map((k) => slider(k, g(k), 'hs'))}</div>
        </div>{' '}
        <div
          className="s4"
          style={{
            display: 'grid',
            gap: '16px',
            alignContent: 'start',
            gridColumn: 'span 4',
          }}
        >
          <div className="cd">
            <div className="rw">
              <h3 style={{ fontSize: '17px' }}>Сводка показателей</h3>
              <span className="pl">{h ? 'Ручной ввод' : 'Нет синхронизации'}</span>
            </div>
            <div className="g2c" style={{ marginTop: '12px' }}>
              {[
                ['Сон', 'Сон'],
                ['Активность', 'Движение'],
                ['Восстановление', 'Восстановление'],
                ['Энергия', 'Самочувствие'],
              ].map((a) => (
                <div key={a[0]} className="tile">
                  <div className="lab">{a[0]}</div>
                  <b>{g(a[1]) == null ? '—' : g(a[1]) + '/10'}</b>
                  <small>
                    {g(a[1]) == null
                      ? 'ожидаются данные'
                      : h
                        ? 'обновлено ' + new Date(h.ts).toLocaleDateString('ru-RU')
                        : ''}
                  </small>
                </div>
              ))}
            </div>
          </div>{' '}
          <div className="cd">
            <h3 style={{ fontSize: '17px', marginBottom: '6px' }}>Устройства и источники</h3>
            {['iPhone / Apple Watch', 'Android', 'Через доступные API'].map((n) => (
              <div key={n} className="it">
                <span className="f">{n}</span>
                <button className="btn sm" data-a="dev">
                  Подключить
                </button>
              </div>
            ))}
            <small>Интеграции в разработке: потребуется отдельное согласие на данные здоровья.</small>
          </div>
        </div>
      </div>
    </>
  )
}
