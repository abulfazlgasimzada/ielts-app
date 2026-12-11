import { useFocusTrap } from './useFocusTrap'
import styles from './shell.module.css'

export function TimeUpDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const dialog = useFocusTrap<HTMLDivElement>()
  return (
    <div className={styles.backdrop}>
      <div
        ref={dialog}
        role="alertdialog"
        aria-modal="true"
        aria-label="Time is up"
        className={styles.dialog}
      >
        <p>Time is up. Your answers have been submitted.</p>
        <button type="button" className={styles.dialogButton} onClick={onClose}>
          OK
        </button>
      </div>
    </div>
  )
}
