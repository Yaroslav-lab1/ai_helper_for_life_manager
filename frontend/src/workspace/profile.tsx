import type { CSSProperties } from 'react'
import type { User } from '../types'
import { head } from './widgets'
import type { ViewModel } from './model'
import { palettes } from './palette'
export function Profile({ model, user }: { model: ViewModel; user: User }) {
  const { data } = model,
    s = data.settings
  const toggle = (key: string, label: string, help: string, on: boolean) => (
    <div className="it">
      <div className="f">
        <b>{label}</b>
        <br />
        <small>{help}</small>
      </div>
      <button
        className={'sw' + (on ? ' on' : '')}
        data-a="sw"
        data-x={key}
        aria-pressed={on}
        aria-label={label}
      />
    </div>
  )
  const row = (title: string, note: string, value: string) => (
    <div className="it">
      <div className="f">
        <b>{title}</b>
        <br />
        <small>{note}</small>
      </div>
      <button className="pl" data-a="pk">
        {value}
      </button>
    </div>
  )
  return (
    <>
      {head(
        'profile',
        'Профиль',
        'Настрой свой рабочий ритм и правила работы Axel One.',
        <button className="btn p" data-a="sa">
          Сохранить настройки
        </button>,
      )}
      <div className="g">
        <div className="s7 stack">
          <div className="cd">
            <div className="rw">
              <h3>Личные данные</h3>
              <button className="btn sm" data-a="pe">
                Редактировать
              </button>
            </div>
            <div className="g2c" style={{ marginTop: 14 }}>
              {[
                ['Имя', user.name],
                ['Чем занимаешься', user.occupation],
                ['Часовой пояс', user.timezone],
                ['Рабочие часы', s.workday_start + ' — ' + s.workday_end],
              ].map(([k, v]) => (
                <div key={k} className="tile">
                  <small>{k}</small>
                  <br />
                  <b style={{ fontSize: 15 }}>{v || 'не указано'}</b>
                </div>
              ))}
            </div>
          </div>
          <div className="cd">
            <h3>Ритм работы</h3>
            {row('Пиковое окно', 'Время для глубокой работы', data.peak)}
            {row('Дневной спад', 'Подходящее время для рутины', data.dip)}
            {row('Фокус-время в неделю', 'Целевой ориентир', s.weekly_focus_hours + ' часов')}
          </div>
        </div>
        <div className="s5 stack">
          <div className="cd">
            <h3>Интерфейс</h3>
            {toggle(
              'dark',
              'Тёмная тема',
              'Переключить оформление',
              document.documentElement.dataset.theme === 'dark',
            )}
            {toggle('notif', 'Уведомления', 'Напоминания и обзор дня', s.notifications_enabled)}
            {toggle('weekly', 'Еженедельный обзор', 'Подводить итоги на главной', data.weekly)}
            {toggle('rm', 'Уменьшить анимации', 'Сократить движение и переходы интерфейса', data.rm)}
          </div>
          <div className="cd">
            <h3>Данные и приватность</h3>
            <p>
              Данные аккаунта сохраняются на сервере. Палитра и параметры отображения привязаны к этому
              браузеру.
            </p>
            <p>
              <small>
                Горячие клавиши: <b>N</b> — новая задача, <b>Esc</b> — закрыть окно.
              </small>
            </p>
            <div style={{ display: 'grid', gap: 8 }}>
              <button className="btn" data-a="export">
                ⤓ Экспортировать данные JSON
              </button>
              <button className="btn" data-a="account">
                Управление аккаунтом
              </button>
              <button className="btn" data-a="logout">
                Выйти
              </button>
            </div>
          </div>
        </div>
        <div className="cd s12">
          <div className="rw">
            <h3>Цветовая гамма</h3>
            <small>
              {(palettes[data.pal] || palettes.lime).n} · работает вместе со светлой и тёмной темой
            </small>
          </div>
          <div className="pal">
            {Object.entries(palettes).map(([k, p]) => (
              <button
                key={k}
                data-a="pal"
                data-x={k}
                aria-label={p.n}
                aria-pressed={k === data.pal}
                className={'pv' + (k === data.pal ? ' on' : '')}
                style={
                  { '--pb': p.bg, '--pa': p.lime, '--pk': p.k, '--pc': p.btn || p.lime } as CSSProperties
                }
              >
                <span className="pm">
                  {['a', 'e', 'b', 'c', 'd'].map((c) => (
                    <i key={c} className={c} />
                  ))}
                </span>
                {p.n}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}
