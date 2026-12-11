import { useEffect } from 'react'
import styles from './passage.module.css'

interface Props {
  top: number
  left: number
  onHighlight: () => void
  onNote: () => void
  onClear: () => void
  onClose: () => void
}

export function SelectionMenu({
  top,
  left,
  onHighlight,
  onNote,
  onClear,
  onClose
}: Props): React.JSX.Element {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') onClose()
    }
    function onMouseDown(event: MouseEvent): void {
      if (!(event.target as Element).closest('[data-selection-menu]')) onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onMouseDown)
    window.addEventListener('scroll', onClose, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('scroll', onClose, true)
    }
  }, [onClose])

  return (
    <div
      role="toolbar"
      aria-label="Selection"
      className={styles.menu}
      style={{ top, left }}
      data-selection-menu
      onMouseDown={(event) => event.preventDefault()}
    >
      <button type="button" onClick={onHighlight}>
        Highlight
      </button>
      <button type="button" onClick={onNote}>
        Notes
      </button>
      <button type="button" onClick={onClear}>
        Clear
      </button>
    </div>
  )
}
