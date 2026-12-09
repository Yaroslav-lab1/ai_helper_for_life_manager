import { useEffect, useState } from 'react'
import { Download, ShieldCheck, Trash2, UserX } from 'lucide-react'
import { api, downloadAccountExport, session } from '../lib/api'

import type { AIConsent, Settings, Subscription, User } from '../types'
import { Loading, PageHeader } from './UI'
import { PrivacyPolicy } from './PrivacyPolicy'
import { SubscriptionSettingsCard } from './BillingPage'

export function SettingsPage({
  user,
  subscription,
  onBilling,
}: {
  user: User
  subscription: Subscription | null
  onBilling: () => void
}) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [consent, setConsent] = useState<AIConsent | null>(null)
  const [saved, setSaved] = useState(false)
  const [consentChecked, setConsentChecked] = useState(false)
  const [privacy, setPrivacy] = useState(false)
  const [accountMessage, setAccountMessage] = useState('')
  const [deleteForm, setDeleteForm] = useState({ password: '', confirmation: '' })
  const [loadError, setLoadError] = useState('')
  const load = () => {
    setLoadError('')
    void Promise.all([
      api<Settings>('/settings').then(setSettings),
      api<AIConsent>('/settings/ai-consent').then(setConsent),
    ]).catch((e) => setLoadError(e.message))
  }
  useEffect(load, [])
  if (loadError)
    return (
      <div role="alert" className="cd">
        {loadError}{' '}
        <button className="btn" onClick={load}>
          Повторить
        </button>
      </div>
    )
  if (!settings || !consent) return <Loading />
  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await api('/settings', {
        method: 'PATCH',
        body: JSON.stringify({ daily_digest_time: settings.daily_digest_time, ai_tone: settings.ai_tone }),
      })
      setSaved(true)
    } catch (err) {
      setAccountMessage((err as Error).message)
    }
  }
  const acceptConsent = async () => {
    if (!consentChecked) return
    setConsent(
      await api<AIConsent>('/settings/ai-consent', {
        method: 'POST',
        body: JSON.stringify({ accepted: true, policy_version: consent.policy_version }),
      }),
    )
    setConsentChecked(false)
  }
  const revokeConsent = async () =>
    setConsent(await api<AIConsent>('/settings/ai-consent', { method: 'DELETE' }))
  const verifyEmail = async () => {
    const result = await api<{ message: string }>('/auth/request-email-verification', { method: 'POST' })
    setAccountMessage(result.message)
  }
  const exportData = async () => {
    await downloadAccountExport()
    setAccountMessage('Экспорт подготовлен и загружен.')
  }
  const deleteAccount = async () => {
    setAccountMessage('')
    try {
      await api('/account', { method: 'DELETE', body: JSON.stringify(deleteForm) })
      localStorage.removeItem('axel.workspace.' + user.id)
      session.clear()
      location.reload()
    } catch (error) {
      setAccountMessage(error instanceof Error ? error.message : 'Не удалось удалить аккаунт')
    }
  }
  return (
    <div className="page">
      <PageHeader eyebrow="Account & preferences" title="Управление аккаунтом" />
      <SubscriptionSettingsCard subscription={subscription} onOpen={onBilling} />
      <form className="settings-layout" onSubmit={save}>
        <section className="card settings-section">
          <h3>Настройки обзора</h3>
          <div className="settings-fields">
            <label>
              Ежедневный обзор
              <input
                type="time"
                required
                value={settings.daily_digest_time}
                onChange={(e) => {
                  setSaved(false)
                  setSettings({ ...settings, daily_digest_time: e.target.value })
                }}
              />
            </label>
            <label>
              Тон помощника
              <select
                value={settings.ai_tone}
                onChange={(e) => {
                  setSaved(false)
                  setSettings({ ...settings, ai_tone: e.target.value })
                }}
              >
                <option value="supportive">Поддерживающий</option>
                <option value="direct">Прямой</option>
                <option value="coach">Коуч</option>
              </select>
            </label>
          </div>
          <div>
            <button className="btn p">Сохранить изменения</button>{' '}
            {saved && <span role="status">Настройки сохранены</span>}
          </div>
        </section>
        <section className="card settings-section consent-section">
          <div className="settings-title">
            <span>
              <ShieldCheck />
            </span>
            <div>
              <h3>Передача контекста в GigaChat</h3>
              <p>
                {consent.active
                  ? 'Согласие действует. Вы можете отозвать его в любой момент.'
                  : 'Без отдельного согласия сервер не отправляет персональный контекст в GigaChat.'}
              </p>
            </div>
          </div>
          <div className="consent-copy">
            <p>
              При облачном AI передаются ваш вопрос и минимально необходимый контекст: события, задачи, цели,
              привычки, показатели нагрузки и рабочие настройки. Цель — сформировать персональный ответ.
            </p>
            <button type="button" className="privacy-link inline" onClick={() => setPrivacy(true)}>
              Прочитать политику конфиденциальности
            </button>
            {!consent.active ? (
              <>
                <label className="consent-check">
                  <input
                    type="checkbox"
                    checked={consentChecked}
                    onChange={(e) => setConsentChecked(e.target.checked)}
                  />
                  <span>
                    Я ознакомился(ась) с политикой версии {consent.policy_version} и явно соглашаюсь на
                    описанную передачу данных в GigaChat.
                  </span>
                </label>
                <button
                  type="button"
                  className="secondary"
                  disabled={!consentChecked}
                  onClick={() => void acceptConsent().catch((e) => setAccountMessage(e.message))}
                >
                  Дать согласие
                </button>
              </>
            ) : (
              <button
                type="button"
                className="danger-button"
                onClick={() => void revokeConsent().catch((e) => setAccountMessage(e.message))}
              >
                Отозвать согласие
              </button>
            )}
          </div>
        </section>
        <section className="card settings-section account-section">
          <div className="settings-title">
            <span>
              <Download />
            </span>
            <div>
              <h3>Данные и аккаунт</h3>
              <p>Экспортируйте данные или безвозвратно удалите аккаунт.</p>
            </div>
          </div>
          <div className="account-tools">
            {!user.email_verified && (
              <div className="account-row">
                <div>
                  <b>Email не подтверждён</b>
                  <p>Подтверждение защищает восстановление доступа.</p>
                </div>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => void verifyEmail().catch((e) => setAccountMessage(e.message))}
                >
                  Отправить ссылку
                </button>
              </div>
            )}
            <div className="account-row">
              <div>
                <b>Экспорт JSON</b>
                <p>Профиль, календарь, задачи, цели, привычки, аналитика и AI-история.</p>
              </div>
              <button
                type="button"
                className="secondary"
                onClick={() => void exportData().catch((e) => setAccountMessage(e.message))}
              >
                <Download /> Скачать
              </button>
            </div>
            <div className="delete-account">
              <div>
                <UserX />
                <span>
                  <b>Удалить аккаунт</b>
                  <small>Все сессии будут отозваны, связанные данные удалены.</small>
                </span>
              </div>
              <div className="settings-fields">
                <label>
                  Текущий пароль
                  <input
                    type="password"
                    value={deleteForm.password}
                    onChange={(e) => setDeleteForm({ ...deleteForm, password: e.target.value })}
                  />
                </label>
                <label>
                  Введите DELETE
                  <input
                    value={deleteForm.confirmation}
                    onChange={(e) => setDeleteForm({ ...deleteForm, confirmation: e.target.value })}
                  />
                </label>
              </div>
              <button
                type="button"
                className="danger-button"
                disabled={!deleteForm.password || deleteForm.confirmation !== 'DELETE'}
                onClick={() => void deleteAccount()}
              >
                <Trash2 /> Удалить безвозвратно
              </button>
            </div>
            {accountMessage && <p className="account-message">{accountMessage}</p>}
          </div>
        </section>
      </form>
      {privacy && <PrivacyPolicy onClose={() => setPrivacy(false)} />}
    </div>
  )
}
