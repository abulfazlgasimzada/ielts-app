import { groupNumbers } from '../../../shared/content/validate'
import type { QuestionGroup } from '../../../shared/content/schema'
import { DiagramLabel } from './DiagramLabel'
import { GapFill } from './GapFill'
import { InlineText } from './InlineText'
import { Matching } from './Matching'
import { McqMulti } from './McqMulti'
import { McqSingle } from './McqSingle'
import { ShortAnswer } from './ShortAnswer'
import { TrueFalse } from './TrueFalse'
import { WordBank } from './WordBank'
import type { GroupProps } from './types'
import styles from './questions.module.css'

type Props = Omit<GroupProps<QuestionGroup['type']>, 'group'> & {
  group: QuestionGroup
  testId: string
}

function heading(numbers: number[]): string {
  const first = Math.min(...numbers)
  const last = Math.max(...numbers)
  return first === last ? `Question ${first}` : `Questions ${first}–${last}`
}

function Body({ group, testId, ...rest }: Props): React.JSX.Element {
  switch (group.type) {
    case 'mcq-single':
      return <McqSingle group={group} {...rest} />
    case 'mcq-multi':
      return <McqMulti group={group} {...rest} />
    case 'tfng':
    case 'ynng':
      return <TrueFalse group={group} {...rest} />
    case 'matching':
      return <Matching group={group} {...rest} />
    case 'gap-fill':
      return <GapFill group={group} {...rest} />
    case 'word-bank':
      return <WordBank group={group} {...rest} />
    case 'short-answer':
      return <ShortAnswer group={group} {...rest} />
    case 'diagram-label':
      return <DiagramLabel group={group} testId={testId} {...rest} />
  }
}

export function QuestionGroupView(props: Props): React.JSX.Element {
  const { group } = props
  return (
    <section className={styles.group} aria-label={heading(groupNumbers(group))}>
      <h3>{heading(groupNumbers(group))}</h3>
      <p className={styles.instructions}>
        <InlineText text={group.instructions} />
      </p>
      <Body {...props} />
    </section>
  )
}
