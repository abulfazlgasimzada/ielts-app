import styles from './ProgressBar.module.css'

export function ProgressBar({ value }: { value: number }): React.JSX.Element {
  const clamped = Math.min(1, Math.max(0, value))
  return (
    <div
      className={styles.track}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
    >
      <div className={styles.fill} style={{ transform: `scaleX(${clamped})` }} />
    </div>
  )
}
