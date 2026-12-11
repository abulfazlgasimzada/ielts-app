import { useState } from 'react'
import { strings } from '../../strings'
import styles from './Results.module.css'

const t = strings.results

export type Row = {
  number: number
  correct: boolean
  given: string | null
  expected: string
  explanation?: string
}

export function QuestionRow({ row }: { row: Row }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <>
      <tr className={styles.row}>
        <td>{row.number}</td>
        <td>{row.given ?? '—'}</td>
        <td>{row.expected}</td>
        <td>
          <span
            role="img"
            aria-label={row.correct ? t.right : t.wrong}
            className={row.correct ? styles.right : styles.wrongMark}
          >
            {row.correct ? '✓' : '✗'}
          </span>
          {row.explanation && (
            <button
              type="button"
              className={styles.explainButton}
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
            >
              {t.explanation}
            </button>
          )}
        </td>
      </tr>
      {open && row.explanation && (
        <tr>
          <td colSpan={4} className={styles.explanation}>
            {row.explanation}
          </td>
        </tr>
      )}
    </>
  )
}
