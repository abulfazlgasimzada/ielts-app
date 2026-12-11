import { useCallback, useEffect, useRef, useState } from 'react'
import type { AnswerHandler } from './types'

const DEBOUNCE_MS = 300

type Props = {
  number: number
  value: string | undefined
  disabled: boolean
  onAnswer: AnswerHandler
  className?: string
  width?: string
  label?: string
}

export function DraftInput({
  number,
  value,
  disabled,
  onAnswer,
  className,
  width,
  label
}: Props): React.JSX.Element {
  const [draft, setDraft] = useState(value ?? '')
  const [seen, setSeen] = useState(value)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pending = useRef<string | null>(null)
  const latest = useRef({ number, onAnswer })

  useEffect(() => {
    latest.current = { number, onAnswer }
  })

  if (value !== seen) {
    setSeen(value)
    if ((value ?? '') !== draft.trim()) setDraft(value ?? '')
  }

  const flush = useCallback((): void => {
    clearTimeout(timer.current)
    if (pending.current === null) return
    const text = pending.current.trim()
    pending.current = null
    latest.current.onAnswer(latest.current.number, text === '' ? null : text)
  }, [])

  useEffect(() => flush, [flush])

  function change(text: string): void {
    setDraft(text)
    pending.current = text
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, DEBOUNCE_MS)
  }

  return (
    <input
      type="text"
      className={className}
      style={width ? { width } : undefined}
      value={draft}
      placeholder={String(number)}
      aria-label={label ?? `Question ${number}`}
      disabled={disabled}
      spellCheck={false}
      autoComplete="off"
      onChange={(e) => change(e.target.value)}
      onBlur={flush}
    />
  )
}
