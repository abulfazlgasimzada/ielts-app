import type { QuestionGroup } from '../../../shared/content/schema'
import type { Responses } from '../../../shared/scoring/score'

export type AnswerHandler = (n: number, value: string | null) => void

export type Review = Record<number, { correct: boolean; expected: string }>

export type GroupProps<T extends QuestionGroup['type']> = {
  group: Extract<QuestionGroup, { type: T }>
  responses: Responses
  onAnswer: AnswerHandler
  review?: Review
  locked: boolean
}
