import { explanationFor } from './explanations'
import { InlineText } from './InlineText'
import { ReviewNote } from './ReviewNote'
import type { GroupProps } from './types'
import styles from './questions.module.css'

export function Matching({
  group,
  responses,
  onAnswer,
  review,
  locked
}: GroupProps<'matching'>): React.JSX.Element {
  const used = new Set(group.questions.map((q) => responses[q.number]))
  return (
    <>
      <div className={styles.box}>
        {group.optionsTitle && <h4>{group.optionsTitle}</h4>}
        <ul className={styles.plain}>
          {group.options.map((option) => (
            <li key={option.key}>
              <strong>{option.key}</strong> {option.text}
            </li>
          ))}
        </ul>
      </div>
      {group.questions.map((q) => {
        const result = review?.[q.number]
        return (
          <div key={q.number} id={`q-${q.number}`} className={styles.row}>
            <label htmlFor={`answer-${q.number}`}>
              <span className={styles.number}>{q.number}</span> <InlineText text={q.prompt} />
            </label>
            <select
              id={`answer-${q.number}`}
              value={responses[q.number] ?? ''}
              disabled={locked || review !== undefined}
              onChange={(e) => onAnswer(q.number, e.target.value || null)}
            >
              <option value="">Select</option>
              {group.options.map((option) => (
                <option
                  key={option.key}
                  value={option.key}
                  disabled={
                    !group.allowReuse && used.has(option.key) && responses[q.number] !== option.key
                  }
                >
                  {option.key}
                </option>
              ))}
            </select>
            {result && <ReviewNote result={result} explanation={explanationFor(group, q.number)} />}
          </div>
        )
      })}
    </>
  )
}
