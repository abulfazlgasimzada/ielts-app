import { memo } from 'react'
import type { QuestionGroup } from '../../../shared/content/schema'
import type { Responses } from '../../../shared/scoring/score'
import { QuestionGroupView } from './QuestionGroupView'
import type { AnswerHandler, Review } from './types'

type Props = {
  groups: QuestionGroup[]
  testId: string
  responses: Responses
  onAnswer: AnswerHandler
  review?: Review
  locked: boolean
}

function QuestionListView({ groups, ...rest }: Props): React.JSX.Element {
  return (
    <div>
      {groups.map((group) => (
        <QuestionGroupView key={group.id} group={group} {...rest} />
      ))}
    </div>
  )
}

export const QuestionList = memo(QuestionListView)
