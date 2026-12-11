import { useEffect, useId, useRef } from 'react'
import { motion } from 'motion/react'
import { springs } from '../motion/springs'
import { Button } from './Button'
import styles from './ConfirmDialog.module.css'

type Props = {
  title: string
  text: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  title,
  text,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel
}: Props): React.JSX.Element {
  const titleId = useId()
  const confirmButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    confirmButton.current?.focus()
  }, [])

  return (
    <div
      className={styles.backdrop}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onCancel()
      }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.dialog}
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={springs.snappy}
      >
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <p className={styles.text}>{text}</p>
        <div className={styles.actions}>
          <Button variant="ghost" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button ref={confirmButton} variant="primary" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </motion.div>
    </div>
  )
}
