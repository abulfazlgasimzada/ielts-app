import type { MutableRefObject } from 'react'
import { ESSAY_MAX_CHARS } from '../../../shared/config'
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

// Windows reports line breaks as \r\n in the clipboard but \n in the textarea.
function normalise(text: string): string {
  return text.replace(/\r\n?/g, '\n')
}

function hasFiles(data: DataTransfer): boolean {
  return data.files?.length > 0 || Array.from(data.types ?? []).includes('Files')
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
    const text = normalise(selectedText(event.currentTarget))
    if (text !== '') clipboardRef.current = text
  }

  function onPaste(event: React.ClipboardEvent<HTMLTextAreaElement>): void {
    if (!exam) return
    if (normalise(event.clipboardData.getData('text')) !== clipboardRef.current)
      event.preventDefault()
  }

  function onDrop(event: React.DragEvent<HTMLTextAreaElement>): void {
    if (hasFiles(event.dataTransfer)) {
      event.preventDefault()
      return
    }
    if (!exam) return
    if (normalise(event.dataTransfer.getData('text')) !== clipboardRef.current) {
      event.preventDefault()
    }
  }

  return (
    <textarea
      className={styles.editor}
      aria-label={label}
      value={value}
      readOnly={readOnly}
      maxLength={ESSAY_MAX_CHARS}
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
