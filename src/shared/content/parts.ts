import type { QuestionGroup, Test } from './schema'

export type Part = { id: string; title: string; groups: QuestionGroup[] }

export type Section = 'reading' | 'listening'

export function sectionParts(test: Test, section: Section): Part[] {
  return section === 'reading' ? (test.reading?.passages ?? []) : (test.listening?.parts ?? [])
}
