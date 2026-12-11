import { explanationFor } from './explanations'
import { RadioQuestion } from './RadioQuestion'
import type { GroupProps } from './types'

export function McqSingle({
  group,
  responses,
  onAnswer,
  review,
  locked
}: GroupProps<'mcq-single'>): React.JSX.Element {
  return (
    <>
      {group.questions.map((q) => (
        <RadioQuestion
          key={q.number}
          number={q.number}
          legend={q.prompt}
          options={q.options.map((o) => ({ key: o.key, label: `${o.key}  ${o.text}` }))}
          value={responses[q.number]}
          disabled={locked || review !== undefined}
          onChange={(key) => onAnswer(q.number, key)}
          result={review?.[q.number]}
          explanation={explanationFor(group, q.number)}
        />
      ))}
    </>
  )
}
