import type { Attempt } from '../../../shared/attempts'
import type { Test } from '../../../shared/content/schema'
import { sectionParts } from '../../../shared/content/parts'
import { scoreResponses } from '../../../shared/scoring/score'

export type WrongAnswer = {
  attemptId: string
  testTitle: string
  number: number
  given: string | null
  expected: string
}

export function wrongAnswers(attempt: Attempt, test: Test): WrongAnswer[] {
  const { section, partIds, responses } = attempt.session
  if (section === 'writing') return []
  const chosen = sectionParts(test, section).filter((p) => partIds.includes(p.id))
  const { perQuestion } = scoreResponses(chosen, responses)
  return Object.entries(perQuestion)
    .filter(([, r]) => !r.correct && r.given !== null)
    .map(([n, r]) => ({
      attemptId: attempt.id,
      testTitle: attempt.testTitle,
      number: Number(n),
      given: r.given,
      expected: r.expected
    }))
    .sort((a, b) => a.number - b.number)
}
