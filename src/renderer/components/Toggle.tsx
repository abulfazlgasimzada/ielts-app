import { motion } from 'motion/react'
import { springs } from '../motion/springs'
import styles from './Toggle.module.css'

type Props = {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}

export function Toggle({ checked, onChange, label }: Props): React.JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`${styles.track} ${checked ? styles.on : ''}`}
      onClick={() => onChange(!checked)}
    >
      <motion.span
        className={styles.thumb}
        animate={{ x: checked ? 20 : 0 }}
        transition={springs.snappy}
      />
    </button>
  )
}
