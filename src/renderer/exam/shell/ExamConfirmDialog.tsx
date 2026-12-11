import { useId } from 'react'
import { useFocusTrap } from './useFocusTrap'
import styles from './shell.module.css'

type Props = {
  title: string
  text: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
}

export function ExamConfirmDialog({
  title,
  text,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel
}: Props): React.JSX.Element {
  const titleId = useId()
  const dialog = useFocusTrap<HTMLDivElement>(onCancel)
  return (
    <div className={styles.backdrop}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.dialog}
      >
        <h2 id={titleId} className={styles.dialogTitle}>
          {title}
        </h2>
        <p>{text}</p>
        <div className={styles.dialogActions}>
          <button type="button" className={styles.dialogButton} onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={styles.dialogButton} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
