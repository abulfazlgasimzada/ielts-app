import type { Passage, Test } from '../../shared/content/schema'
import type { SessionState } from '../../shared/exam/session'
import { partNumbers } from '../../shared/content/validate'

export function selectedPassages(test: Test, state: SessionState): Passage[] {
  const all = test.reading?.passages ?? []
  return state.partIds.flatMap((id) => all.filter((p) => p.id === id))
}

export function allQuestionNumbers(test: Test, state: SessionState): number[] {
  return selectedPassages(test, state).flatMap(partNumbers)
}

export function partNumber(test: Test, passage: Passage): number {
  return (test.reading?.passages.findIndex((p) => p.id === passage.id) ?? 0) + 1
}
