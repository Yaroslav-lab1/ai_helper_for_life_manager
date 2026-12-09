import { useEffect, useRef, useState, type ReactNode } from 'react'
export type Field = {
  name: string
  label: string
  type?: string
  value?: string | number
  options?: [string, string][]
  required?: boolean
  min?: number
  max?: number
  maxLength?: number
}
export type FormValues = Record<string, string>
export type DialogSpec = {
  title: string
  fields?: Field[]
  body?: ReactNode
  submit?: string
  onSubmit?: (values: FormValues) => Promise<void> | void
}
export function Dialog({ spec, onClose }: { spec: DialogSpec; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null),
    busy = useRef(false)
  const [pending, setPending] = useState(false),
    [error, setError] = useState('')
  useEffect(() => {
    const dialog = ref.current!,
      previous = document.activeElement
    dialog.showModal?.()
    dialog.querySelector<HTMLElement>('input,select,textarea,button')?.focus()
    return () => {
      dialog.close?.()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [])
  const close = () => {
    if (!busy.current) onClose()
  }
  return (
    <dialog
      ref={ref}
      open={!HTMLDialogElement.prototype.showModal || undefined}
      className="workspace-dialog"
      aria-label={spec.title}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          close()
        }
      }}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="md">
        <h2>{spec.title}</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (busy.current) return
            busy.current = true
            setPending(true)
            setError('')
            try {
              await spec.onSubmit?.(Object.fromEntries(new FormData(e.currentTarget)) as FormValues)
              onClose()
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Не удалось сохранить')
            } finally {
              busy.current = false
              setPending(false)
            }
          }}
        >
          {spec.fields?.map((f) => (
            <label key={f.name} className="fl">
              {f.label}
              {f.options ? (
                <select name={f.name} defaultValue={f.value}>
                  {f.options.map(([value, title]) => (
                    <option key={value} value={value}>
                      {title}
                    </option>
                  ))}
                </select>
              ) : f.type === 'textarea' ? (
                <textarea name={f.name} defaultValue={f.value} maxLength={f.maxLength} />
              ) : (
                <input
                  name={f.name}
                  type={f.type || 'text'}
                  defaultValue={f.value}
                  required={f.required}
                  min={f.min}
                  max={f.max}
                  maxLength={f.maxLength}
                />
              )}
            </label>
          ))}
          {spec.body}
          {error && (
            <p role="alert" className="warn">
              {error}
            </p>
          )}
          <div className="ma">
            <button type="button" className="btn" disabled={pending} onClick={close}>
              {spec.submit ? 'Отмена' : 'Закрыть'}
            </button>
            {spec.submit && (
              <button className="btn p" disabled={pending}>
                {pending ? 'Сохранение…' : spec.submit}
              </button>
            )}
          </div>
        </form>
      </div>
    </dialog>
  )
}
