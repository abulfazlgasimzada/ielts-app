import { useState } from 'react'
import { explanationFor } from './explanations'
import { GapText } from './GapText'
import { ReviewNote } from './ReviewNote'
import { useChipDrag } from './useChipDrag'
import type { GroupProps } from './types'
import styles from './questions.module.css'

export function WordBank({
  group,
  responses,
  onAnswer,
  review,
  locked
}: GroupProps<'word-bank'>): React.JSX.Element {
  const [active, setActive] = useState<number | null>(null)
  const disabled = locked || review !== undefined
  const used = new Set(Object.keys(group.answers).map((n) => responses[Number(n)]))
  const textOf = (key: string): string => group.options.find((o) => o.key === key)?.text ?? ''
  const { drag, begin, move, end, consumeDragClick } = useChipDrag((slot, key) => {
    if (slot in group.answers) onAnswer(slot, key)
  })

  function pick(key: string): void {
    if (active === null) return
    onAnswer(active, key)
    setActive(null)
  }

  function renderGap(n: number): React.ReactNode {
    const value = responses[n]
    const result = review?.[n]
    return (
      <span
        id={`q-${n}`}
        data-slot={n}
        className={styles.gap}
        onKeyDown={(e) => e.key === 'Escape' && setActive(null)}
      >
        <button
          type="button"
          className={value ? styles.slotFilled : styles.slot}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={active === n}
          aria-label={value ? `Question ${n}, ${value}` : `Question ${n}, empty`}
          onClick={() => setActive(active === n ? null : n)}
        >
          {value ? `${value}  ${textOf(value)}` : n}
        </button>
        {value && !disabled && (
          <button
            type="button"
            className={styles.clear}
            aria-label={`Clear question ${n}`}
            onClick={() => onAnswer(n, null)}
          >
            ×
          </button>
        )}
        {active === n && (
          <ul role="listbox" aria-label={`Options for question ${n}`} className={styles.listbox}>
            {group.options.map((option) => (
              <li key={option.key} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={value === option.key}
                  disabled={used.has(option.key) && value !== option.key}
                  onClick={() => pick(option.key)}
                >
                  {option.key} {option.text}
                </button>
              </li>
            ))}
          </ul>
        )}
        {result && <ReviewNote result={result} explanation={explanationFor(group, n)} />}
      </span>
    )
  }

  return (
    <div>
      {group.title && <h4>{group.title}</h4>}
      <div className={styles.bank} aria-label="Word bank" role="group">
        {group.options.map((option) => {
          const isUsed = used.has(option.key)
          const dragging = drag?.key === option.key
          return (
            <button
              key={option.key}
              type="button"
              className={dragging ? styles.chipDragging : styles.chip}
              disabled={disabled || isUsed}
              style={dragging ? { transform: `translate(${drag.dx}px, ${drag.dy}px)` } : undefined}
              onPointerDown={begin}
              onPointerMove={(e) => move(e, option.key)}
              onPointerUp={(e) => end(e, option.key)}
              onPointerCancel={(e) => end(e, option.key)}
              onClick={() => !consumeDragClick() && pick(option.key)}
            >
              <strong>{option.key}</strong> {option.text}
            </button>
          )
        })}
      </div>
      {group.lines.map((line, i) => (
        <p key={i} className={styles.line}>
          <GapText text={line} renderGap={renderGap} />
        </p>
      ))}
    </div>
  )
}
