import { useEffect, useRef, useState } from 'react'
import { write } from './forms'
import type { Timer } from './model'
export function useFocusTimer(refresh: () => void, toast: (text: string) => void) {
  const [timer, setTimer] = useState<Timer>({ tot: 1500, rem: 1500, run: false, task: '' })
  const end = useRef(0),
    pausedMs = useRef<number | null>(null),
    sessionKey = useRef(''),
    saving = useRef(false)
  const reset = () => {
    pausedMs.current = null
    end.current = 0
    sessionKey.current = ''
    setTimer((t) => ({ ...t, rem: t.tot, run: false }))
  }
  async function finish(remainingMs = timer.run ? Math.max(0, end.current - Date.now()) : pausedMs.current ?? timer.rem * 1000) {
    if (saving.current) return
    const minutes = Math.floor((timer.tot * 1000 - remainingMs) / 60000)
    if (!minutes) {
      reset()
      toast('Меньше минуты — не сохраняю')
      return
    }
    saving.current = true
    pausedMs.current = remainingMs
    setTimer((t) => ({ ...t, rem: Math.ceil(remainingMs / 1000), run: false }))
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
      if (timer.run) {
        pausedMs.current = Math.max(0, end.current - Date.now())
        setTimer((t) => ({ ...t, rem: Math.ceil(pausedMs.current! / 1000), run: false }))
      } else {
        end.current = Date.now() + (pausedMs.current ?? timer.rem * 1000)
        setTimer((t) => ({ ...t, run: true }))
      }
    }
    if (action === 'tr') reset()
    if (action === 'tdc' && !timer.run) {
      const duration = timer.tot === 900 ? 1500 : timer.tot === 1500 ? 3000 : 900
      sessionKey.current = ''
      pausedMs.current = null
      setTimer((t) => ({ ...t, tot: duration, rem: duration }))
    }
    if (action === 'finish') void finish()
  }
  return { timer, control, link: (task: string) => setTimer((t) => ({ ...t, task })) }
}
