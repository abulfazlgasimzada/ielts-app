import { DraftInput } from './DraftInput'
import { explanationFor } from './explanations'
import { ReviewDetail, ReviewMark } from './ReviewNote'
import type { GroupProps } from './types'
import styles from './questions.module.css'

export function DiagramLabel({
  group,
  responses,
  onAnswer,
  review,
  locked,
  testId
}: GroupProps<'diagram-label'> & { testId: string }): React.JSX.Element {
  return (
    <div>
      <div className={styles.diagram}>
        <img
          src={`ielts-content://test/${testId}/${encodeURI(group.image.src)}`}
          alt={group.image.alt}
        />
        {group.labels.map((label) => {
          const result = review?.[label.number]
          return (
            <span
              key={label.number}
              id={`q-${label.number}`}
              className={styles.pin}
              style={{ left: `${label.x}%`, top: `${label.y}%` }}
            >
              <DraftInput
                number={label.number}
                value={responses[label.number]}
                disabled={locked || review !== undefined}
                onAnswer={onAnswer}
                width="10ch"
              />
              {result && <ReviewMark result={result} />}
            </span>
          )
        })}
      </div>
      {review &&
        group.labels.map((label) => (
          <p key={label.number} className={styles.reviewRow}>
            <span className={styles.number}>{label.number}</span>
            <ReviewDetail
              result={review[label.number]}
              explanation={explanationFor(group, label.number)}
            />
          </p>
        ))}
    </div>
  )
}
