import type { MutableRefObject } from 'react'
import styles from './writing.module.css'

type Props = {
  value: string
  onChange: (value: string) => void
  mode: 'practice' | 'exam'
  /** Last text copied or cut from an essay editor, shared by both tasks. */
  clipboard: MutableRefObject<string>
  label: string
  readOnly?: boolean
}

function selectedText(box: HTMLTextAreaElement): string {
  return box.value.slice(box.selectionStart, box.selectionEnd)
}

export function EssayEditor({
  value,
  onChange,
  mode,
  clipboard: clipboardRef,
  label,
  readOnly = false
}: Props): React.JSX.Element {
  const exam = mode === 'exam'

  function remember(event: React.SyntheticEvent<HTMLTextAreaElement>): void {
    const text = selectedText(event.currentTarget)
    if (text !== '') clipboardRef.current = text
  }

  function onPaste(event: React.ClipboardEvent<HTMLTextAreaElement>): void {
    if (!exam) return
    if (event.clipboardData.getData('text') !== clipboardRef.current) event.preventDefault()
  }

  function onDrop(event: React.DragEvent<HTMLTextAreaElement>): void {
    if (!exam) return
    if (event.dataTransfer.getData('text') !== clipboardRef.current) event.preventDefault()
  }

  return (
    <textarea
      className={styles.editor}
      aria-label={label}
      value={value}
      readOnly={readOnly}
      spellCheck={false}
      autoCorrect="off"
      autoCapitalize="off"
      autoComplete="off"
      onChange={(event) => onChange(event.target.value)}
      onCopy={remember}
      onCut={remember}
      onDragStart={remember}
      onPaste={onPaste}
      onDrop={onDrop}
    />
  )
}
