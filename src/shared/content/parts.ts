import type { QuestionGroup, Test } from './schema'

export type Part = { id: string; title: string; groups: QuestionGroup[] }

export type Section = 'reading' | 'listening' | 'writing'

export function sectionParts(test: Test, section: Section): Part[] {
  if (section === 'reading') return test.reading?.passages ?? []
  if (section === 'listening') return test.listening?.parts ?? []
  return (test.writing?.tasks ?? []).map((task) => ({ id: task.id, title: task.title, groups: [] }))
}
