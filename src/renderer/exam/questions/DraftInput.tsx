import { useState } from 'react'
import type { AnswerHandler } from './types'

type Props = {
  number: number
  value: string | undefined
  disabled: boolean
  onAnswer: AnswerHandler
  className?: string
  width?: string
  label?: string
}

// The draft keeps spaces the user is still typing; the stored answer is always trimmed.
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

  if (value !== seen) {
    setSeen(value)
    if ((value ?? '') !== draft.trim()) setDraft(value ?? '')
  }

  function change(text: string): void {
    setDraft(text)
    const trimmed = text.trim()
    onAnswer(number, trimmed === '' ? null : trimmed)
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
    />
  )
}
