import styles from './shell.module.css'

export function TimeUpDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  return (
    <div className={styles.backdrop}>
      <div role="alertdialog" aria-modal="true" aria-label="Time is up" className={styles.dialog}>
        <p>Time is up. Your answers have been submitted.</p>
        <button type="button" className={styles.dialogButton} autoFocus onClick={onClose}>
          OK
        </button>
      </div>
    </div>
  )
}
