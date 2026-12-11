import { useFocusTrap } from './useFocusTrap'
import styles from './shell.module.css'

type Props = { mode: 'practice' | 'exam'; onContinue: () => void }

export function PausedOverlay({ mode, onContinue }: Props): React.JSX.Element {
  const text = mode === 'exam' ? 'Your test was interrupted. Continue when ready.' : 'Paused'
  const overlay = useFocusTrap<HTMLDivElement>()
  return (
    <div
      ref={overlay}
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="Paused"
    >
      <p>{text}</p>
      <button type="button" className={styles.dialogButton} onClick={onContinue}>
        Continue
      </button>
    </div>
  )
}
