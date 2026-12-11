import { explanationFor } from './explanations'
import { InlineText } from './InlineText'
import { ReviewNote } from './ReviewNote'
import type { GroupProps } from './types'
import styles from './questions.module.css'

const COUNT_WORDS: Record<number, string> = { 2: 'TWO', 3: 'THREE', 4: 'FOUR', 5: 'FIVE' }

export function McqMulti({
  group,
  responses,
  onAnswer,
  review,
  locked
}: GroupProps<'mcq-multi'>): React.JSX.Element {
  const numbers = [...group.numbers].sort((a, b) => a - b)
  const selected = numbers.flatMap((n) => responses[n] || [])
  const full = selected.length >= numbers.length
  const disabled = locked || review !== undefined

  function toggle(key: string): void {
    const next = selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key]
    if (next.length > numbers.length) return
    next.sort()
    numbers.forEach((n, i) => {
      const value = next[i] ?? null
      if (value !== (responses[n] || null)) onAnswer(n, value)
    })
  }

  return (
    <fieldset id={`q-${numbers[0]}`} tabIndex={-1} className={styles.question}>
      <legend>
        <InlineText text={group.prompt} />
      </legend>
      <p className={styles.hint}>Choose {COUNT_WORDS[numbers.length] ?? numbers.length} letters.</p>
      {numbers.slice(1).map((n) => (
        <span key={n} id={`q-${n}`} tabIndex={-1} />
      ))}
      {group.options.map((option) => (
        <label key={option.key} className={styles.choice}>
          <input
            type="checkbox"
            checked={selected.includes(option.key)}
            disabled={disabled || (full && !selected.includes(option.key))}
            onChange={() => toggle(option.key)}
          />
          <span>{`${option.key}  ${option.text}`}</span>
        </label>
      ))}
      {review &&
        numbers.map((n) => (
          <p key={n} className={styles.reviewRow}>
            <span className={styles.number}>{n}</span>
            <ReviewNote result={review[n]} explanation={explanationFor(group, n)} />
          </p>
        ))}
    </fieldset>
  )
}
