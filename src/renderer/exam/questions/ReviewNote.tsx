import type { Review } from './types'
import styles from './questions.module.css'

type Result = Review[number]

export function ReviewMark({ result }: { result: Result }): React.JSX.Element {
  return (
    <span
      role="img"
      aria-label={result.correct ? 'Correct' : 'Incorrect'}
      className={result.correct ? styles.right : styles.wrong}
    >
      {result.correct ? '✓' : '✗'}
    </span>
  )
}

export function ReviewDetail({
  result,
  explanation
}: {
  result: Result
  explanation?: string
}): React.JSX.Element | null {
  if (result.correct) return null
  return (
    <span className={styles.detail}>
      <span>Correct answer: {result.expected}</span>
      {explanation && <span className={styles.explanation}>{explanation}</span>}
    </span>
  )
}

export function ReviewNote(props: { result: Result; explanation?: string }): React.JSX.Element {
  return (
    <span className={styles.note}>
      <ReviewMark result={props.result} />
      <ReviewDetail {...props} />
    </span>
  )
}
