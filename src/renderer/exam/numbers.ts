import { sectionParts, type Part } from '../../shared/content/parts'
import type { Test, WritingTask } from '../../shared/content/schema'
import type { SessionState } from '../../shared/exam/session'
import { partNumbers } from '../../shared/content/validate'

type PartSelection = Pick<SessionState, 'section' | 'partIds'>

export function selectedParts(test: Test, state: PartSelection): Part[] {
  const all = sectionParts(test, state.section)
  return state.partIds.flatMap((id) => all.filter((p) => p.id === id))
}

export function allQuestionNumbers(test: Test, state: PartSelection): number[] {
  return selectedParts(test, state).flatMap(partNumbers)
}

// Position in the whole section, not in the selection.
export function partNumber(test: Test, section: SessionState['section'], part: Part): number {
  return sectionParts(test, section).findIndex((p) => p.id === part.id) + 1
}

export function writingTask(test: Test, part: Part): WritingTask | undefined {
  return test.writing?.tasks.find((t) => t.id === part.id)
}
