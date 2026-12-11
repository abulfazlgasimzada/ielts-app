import { useCallback, useMemo, useRef, useState } from 'react'
import type { Passage } from '../../../shared/content/schema'
import {
  addHighlight,
  clearRange,
  diffAnnotations,
  type Annotation
} from '../../../shared/exam/annotations'
import type { SessionAction } from '../../../shared/exam/session'
import { AnnotatedText } from './AnnotatedText'
import { NotePopover } from './NotePopover'
import { NotesPanel } from './NotesPanel'
import { SelectionMenu } from './SelectionMenu'
import { selectionToRanges, type BlockRange } from './selection'
import styles from './passage.module.css'

interface Props {
  passage: Passage
  testId: string
  annotations: Annotation[]
  dispatch: (action: SessionAction) => void
}

interface Spot {
  top: number
  left: number
}

type Selected = Spot & { ranges: BlockRange[] }
type OpenNote = Spot & ({ id: string } | { draft: BlockRange })

export function PassageView({ passage, testId, annotations, dispatch }: Props): React.JSX.Element {
  const root = useRef<HTMLElement>(null)
  const [selected, setSelected] = useState<Selected | null>(null)
  const [openNote, setOpenNote] = useState<OpenNote | null>(null)
  const [notesShown, setNotesShown] = useState(false)

  const notes = useMemo(() => annotations.filter((a) => a.kind === 'note'), [annotations])
  const noteNumbers = useMemo(() => new Map(notes.map((n, i) => [n.id, i + 1])), [notes])
  const blockText = useMemo(
    () => new Map(passage.blocks.map((b) => [b.id, 'text' in b ? b.text : ''])),
    [passage]
  )
  const closeMenu = useCallback(() => setSelected(null), [])
  const closeNote = useCallback(() => setOpenNote(null), [])

  function spotFor(rect: DOMRect): Spot {
    const box = root.current?.getBoundingClientRect()
    return { top: rect.bottom - (box?.top ?? 0) + 4, left: rect.right - (box?.left ?? 0) }
  }

  function showMenu(): boolean {
    const sel = window.getSelection()
    if (!root.current || !sel) return false
    const ranges = selectionToRanges(root.current, sel)
    if (ranges.length === 0) return false
    setSelected({ ...spotFor(sel.getRangeAt(0).getBoundingClientRect()), ranges })
    return true
  }

  function replaceAnnotations(next: Annotation[]): void {
    const { removedIds, added } = diffAnnotations(annotations, next)
    removedIds.forEach((id) => dispatch({ type: 'removeAnnotation', id }))
    added.forEach((annotation) => dispatch({ type: 'addAnnotation', annotation }))
  }

  function finishSelection(): void {
    setSelected(null)
    window.getSelection()?.removeAllRanges()
  }

  function highlightSelection(): void {
    if (!selected) return
    const next = selected.ranges.reduce(
      (list, r) => addHighlight(list, { ...r, id: crypto.randomUUID(), kind: 'highlight' }),
      annotations
    )
    replaceAnnotations(next)
    finishSelection()
  }

  function clearSelection(): void {
    if (!selected) return
    replaceAnnotations(
      selected.ranges.reduce((list, r) => clearRange(list, r.blockId, r.start, r.end), annotations)
    )
    finishSelection()
  }

  function startNote(): void {
    if (!selected) return
    setOpenNote({ top: selected.top, left: selected.left, draft: selected.ranges[0] })
    finishSelection()
  }

  function showNote(id: string, anchor: HTMLElement): void {
    const box = anchor.getBoundingClientRect()
    setSelected(null)
    setOpenNote({ ...spotFor(box), id })
  }

  function saveNote(text: string): void {
    if (!openNote) return
    if ('id' in openNote) {
      if (text === '') dispatch({ type: 'removeAnnotation', id: openNote.id })
      else dispatch({ type: 'setNote', id: openNote.id, note: text })
    } else if (text !== '') {
      dispatch({
        type: 'addAnnotation',
        annotation: { ...openNote.draft, id: crypto.randomUUID(), kind: 'note', note: text }
      })
    }
    setOpenNote(null)
  }

  function deleteNote(): void {
    if (openNote && 'id' in openNote) dispatch({ type: 'removeAnnotation', id: openNote.id })
    setOpenNote(null)
  }

  const openNoteText =
    openNote && 'id' in openNote ? (notes.find((n) => n.id === openNote.id)?.note ?? '') : ''
  const noteEntries = notes.map((annotation) => ({
    annotation,
    quote: (blockText.get(annotation.blockId) ?? '').slice(annotation.start, annotation.end)
  }))

  return (
    <article
      ref={root}
      className={styles.passage}
      onMouseUp={() => {
        showMenu()
      }}
      onKeyUp={(event) => {
        if (event.shiftKey) showMenu()
      }}
      onContextMenu={(event) => {
        if (showMenu()) event.preventDefault()
      }}
    >
      <header className={styles.header}>
        <h2>{passage.title}</h2>
        <button
          type="button"
          className={styles.notesButton}
          aria-expanded={notesShown}
          onClick={() => setNotesShown((shown) => !shown)}
        >
          Notes ({notes.length})
        </button>
      </header>
      {notesShown && (
        <NotesPanel
          entries={noteEntries}
          onDelete={(id) => dispatch({ type: 'removeAnnotation', id })}
        />
      )}
      {passage.blocks.map((block) => {
        if (block.type === 'image') {
          return (
            <img
              key={block.id}
              className={styles.image}
              src={`ielts-content://test/${testId}/${encodeURI(block.src)}`}
              alt={block.alt}
            />
          )
        }
        const text = (
          <span data-block-id={block.id}>
            <AnnotatedText
              text={block.text}
              annotations={annotations.filter((a) => a.blockId === block.id)}
              noteNumbers={noteNumbers}
              onOpenNote={showNote}
            />
          </span>
        )
        if (block.type === 'heading') return <h3 key={block.id}>{text}</h3>
        return (
          <p key={block.id}>
            {block.label && <strong className={styles.label}>{block.label}</strong>}
            {text}
          </p>
        )
      })}
      {selected && (
        <SelectionMenu
          top={selected.top}
          left={selected.left}
          onHighlight={highlightSelection}
          onNote={startNote}
          onClear={clearSelection}
          onClose={closeMenu}
        />
      )}
      {openNote && (
        <NotePopover
          key={'id' in openNote ? openNote.id : 'draft'}
          top={openNote.top}
          left={openNote.left}
          initialText={openNoteText}
          onSave={saveNote}
          onDelete={deleteNote}
          onClose={closeNote}
        />
      )}
    </article>
  )
}
