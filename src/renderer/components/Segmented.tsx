import { useId } from 'react'
import { motion } from 'motion/react'
import { springs } from '../motion/springs'
import styles from './Segmented.module.css'

type Props<T extends string> = {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}

export function Segmented<T extends string>({
  value,
  options,
  onChange
}: Props<T>): React.JSX.Element {
  const pillId = useId()
  return (
    <div className={styles.group} role="radiogroup">
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            className={`${styles.option} ${selected ? styles.selected : ''}`}
            onClick={() => onChange(option.value)}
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
