import type { Annotation } from '../../../shared/exam/annotations'
import styles from './passage.module.css'

interface NoteEntry {
  annotation: Annotation
  quote: string
}

export function NotesPanel({
  entries,
  onDelete
}: {
  entries: NoteEntry[]
  onDelete: (id: string) => void
}): React.JSX.Element {
  return (
    <section className={styles.notesPanel} aria-label="Notes">
      {entries.length === 0 ? (
        <p>No notes yet. Select some text and choose Notes.</p>
      ) : (
        <ol>
          {entries.map(({ annotation, quote }) => (
            <li key={annotation.id}>
              <q>{quote}</q>
              <p>{annotation.note}</p>
              <button type="button" onClick={() => onDelete(annotation.id)}>
                Delete
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
