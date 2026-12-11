import { segmentText, type Annotation } from '../../../shared/exam/annotations'
import styles from './passage.module.css'

interface Props {
  text: string
  annotations: Annotation[]
  noteNumbers: Map<string, number>
  onOpenNote: (id: string, anchor: HTMLElement) => void
}

export function AnnotatedText({
  text,
  annotations,
  noteNumbers,
  onOpenNote
}: Props): React.JSX.Element {
  return (
    <>
      {segmentText(text, annotations).map((segment) => {
        if (segment.annotationIds.length === 0) return segment.text
        const note = annotations.find(
          (a) => a.kind === 'note' && segment.annotationIds.includes(a.id)
        )
        if (!note) {
          return (
            <mark key={segment.start} className={styles.highlight}>
              {segment.text}
            </mark>
          )
        }
        const endsNote = segment.start + segment.text.length === note.end
        return (
          <mark
            key={segment.start}
            className={`${styles.highlight} ${styles.noted}`}
            data-marker={endsNote ? noteNumbers.get(note.id) : undefined}
            title={note.note}
            tabIndex={0}
            onClick={(event) => onOpenNote(note.id, event.currentTarget)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              onOpenNote(note.id, event.currentTarget)
            }}
          >
            {segment.text}
          </mark>
        )
      })}
    </>
  )
}
