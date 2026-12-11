import { useId, useRef } from 'react'
import { motion } from 'motion/react'
import { springs } from '../motion/springs'
import styles from './Segmented.module.css'

type Props<T extends string> = {
  value: T
  options: { value: T; label: string; disabled?: boolean }[]
  onChange: (value: T) => void
  label?: string
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label
}: Props<T>): React.JSX.Element {
  const pillId = useId()
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  function moveBy(index: number, step: number): void {
    let next = (index + step + options.length) % options.length
    while (options[next].disabled && next !== index) {
      next = (next + step + options.length) % options.length
    }
    onChange(options[next].value)
    buttons.current[next]?.focus()
  }

  function onKeyDown(event: React.KeyboardEvent, index: number): void {
    if (event.key === 'ArrowRight') moveBy(index, 1)
    else if (event.key === 'ArrowLeft') moveBy(index, -1)
    else return
    event.preventDefault()
  }

  return (
    <div className={styles.group} role="radiogroup" aria-label={label}>
      {options.map((option, index) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            ref={(node) => {
              buttons.current[index] = node
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={option.disabled}
            tabIndex={selected ? 0 : -1}
            className={`${styles.option} ${selected ? styles.selected : ''}`}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {selected && (
              <motion.span layoutId={pillId} className={styles.pill} transition={springs.snappy} />
            )}
            <span className={styles.label}>{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
