import { DraftInput } from './DraftInput'
import { explanationFor } from './explanations'
import { InlineText } from './InlineText'
import { plainText } from './plainText'
import { ReviewNote } from './ReviewNote'
import type { GroupProps } from './types'
import styles from './questions.module.css'

export function ShortAnswer({
  group,
  responses,
  onAnswer,
  review,
  locked
}: GroupProps<'short-answer'>): React.JSX.Element {
  return (
    <>
      {group.questions.map((q) => {
        const result = review?.[q.number]
        return (
          <div key={q.number} id={`q-${q.number}`} className={styles.row}>
            <p className={styles.prompt}>
              <span className={styles.number}>{q.number}</span> <InlineText text={q.prompt} />
            </p>
            <DraftInput
              number={q.number}
              value={responses[q.number]}
              disabled={locked || review !== undefined}
              onAnswer={onAnswer}
              label={`Question ${q.number}: ${plainText(q.prompt)}`}
              className={styles.wideInput}
            />
            {result && <ReviewNote result={result} explanation={explanationFor(group, q.number)} />}
          </div>
        )
      })}
    </>
  )
}
