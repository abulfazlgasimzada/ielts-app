import { memo } from 'react'
function QuestionListView({ numbers }: { numbers: number[] }): React.JSX.Element {
  return (
    <ul>
      {numbers.map((n) => (
        <li key={n} id={`q-${n}`} tabIndex={-1}>
          Question {n}
        </li>
      ))}
    </ul>
  )
}

export const QuestionList = memo(QuestionListView)
