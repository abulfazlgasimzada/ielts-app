import { explanationFor } from './explanations'
import { RadioQuestion } from './RadioQuestion'
import type { GroupProps } from './types'

const LABELS = {
  tfng: ['TRUE', 'FALSE', 'NOT GIVEN'],
  ynng: ['YES', 'NO', 'NOT GIVEN']
}

export function TrueFalse({
  group,
  responses,
  onAnswer,
  review,
  locked
}: Omit<GroupProps<'tfng'>, 'group'> & {
  group: GroupProps<'tfng'>['group'] | GroupProps<'ynng'>['group']
}): React.JSX.Element {
  const options = LABELS[group.type].map((label) => ({ key: label, label }))
  return (
    <>
      {group.questions.map((q) => (
        <RadioQuestion
          key={q.number}
          number={q.number}
          legend={q.statement}
          options={options}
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
