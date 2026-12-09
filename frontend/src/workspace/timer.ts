import { useEffect, useRef, useState } from 'react'
import { write } from './forms'
import type { Timer } from './model'
export function useFocusTimer(refresh: () => void, toast: (text: string) => void) {
  const [timer, setTimer] = useState<Timer>({ tot: 1500, rem: 1500, run: false, task: '' })
  const end = useRef(0),
    sessionKey = useRef(''),
    saving = useRef(false)
  const reset = () => {
    end.current = 0
    sessionKey.current = ''
    setTimer((t) => ({ ...t, rem: t.tot, run: false }))
  }
  async function finish(remaining = timer.rem) {
    if (saving.current) return
    const minutes = Math.floor((timer.tot - remaining) / 60)
    if (!minutes) {
      reset()
      toast('Меньше минуты — не сохраняю')
      return
    }
    saving.current = true
    setTimer((t) => ({ ...t, rem: remaining, run: false }))
    try {
      sessionKey.current ||= crypto.randomUUID()
      await write('/focus-sessions', 'POST', {
        session_key: sessionKey.current,
        minutes,
        task_id: Number(timer.task) || null,
      })
      reset()
      refresh()
      toast('Сессия записана: ' + minutes + ' мин')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      saving.current = false
    }
  }
  useEffect(() => {
    if (!timer.run) return
    const id = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((end.current - Date.now()) / 1000))
      if (!remaining) {
        window.clearInterval(id)
        void finish(0)
      } else setTimer((t) => (t.rem === remaining ? t : { ...t, rem: remaining }))
    }, 200)
    return () => window.clearInterval(id)
  }, [timer.run, timer.task, timer.tot])
  function control(action: string) {
    if (saving.current) return
    if (action === 'ts') {
      if (!timer.rem) {
        void finish()
        return
      }
      if (!timer.run) end.current = Date.now() + timer.rem * 1000
      setTimer((t) => ({ ...t, run: !t.run }))
    }
    if (action === 'tr') reset()
    if (action === 'tdc' && !timer.run) {
      const duration = timer.tot === 900 ? 1500 : timer.tot === 1500 ? 3000 : 900
      sessionKey.current = ''
      setTimer((t) => ({ ...t, tot: duration, rem: duration }))
    }
    if (action === 'finish') void finish()
  }
  return { timer, control, link: (task: string) => setTimer((t) => ({ ...t, task })) }
}
