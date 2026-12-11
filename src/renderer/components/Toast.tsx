import { useCallback, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { springs } from '../motion/springs'
import { strings } from '../strings'
import { ToastContext } from './toastContext'
import styles from './Toast.module.css'

type ToastItem = { id: number; message: string }

export function ToastProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [items, setItems] = useState<ToastItem[]>([])

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id))
  }, [])

  const show = useCallback(
    (message: string) => {
      const id = Date.now() + Math.random()
      setItems((current) => [...current, { id, message }])
      setTimeout(() => dismiss(id), 4000)
    },
    [dismiss]
  )

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className={styles.stack} role="status" aria-live="polite">
        <AnimatePresence>
          {items.map((item) => (
            <motion.div
              key={item.id}
              className={styles.toast}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={springs.snappy}
            >
              <span>{item.message}</span>
              <button
                type="button"
                className={styles.close}
                aria-label={strings.toast.close}
                onClick={() => dismiss(item.id)}
              >
                ×
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}
