import { useEffect, useRef, useState } from 'react'
import styles from './passage.module.css'

interface Props {
  top: number
  left: number
  initialText: string
  onSave: (text: string) => void
  onDelete: () => void
  onClose: () => void
}

export function NotePopover({
  top,
  left,
  initialText,
  onSave,
  onDelete,
  onClose
}: Props): React.JSX.Element {
  const [text, setText] = useState(initialText)
  const field = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    field.current?.focus()
    function onMouseDown(event: MouseEvent): void {
      if (!(event.target as Element).closest('[data-note-popover]')) onClose()
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [onClose])

  return (
    <div
      role="dialog"
      aria-label="Note"
      className={styles.popover}
      style={{ top, left }}
      data-note-popover
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
    >
      <textarea
        ref={field}
        aria-label="Note text"
        rows={4}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className={styles.popoverActions}>
        <button type="button" onClick={() => onSave(text.trim())}>
          Save
        </button>
        <button type="button" onClick={onDelete}>
          Delete
        </button>
      </div>
    </div>
  )
}
