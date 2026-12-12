import type { Attempt } from '../../../shared/attempts'
import type { Section } from '../../../shared/content/parts'
import type { Test } from '../../../shared/content/schema'
import { createSession } from '../../../shared/exam/session'

// A real exam attempt for one section of a full exam, with a fresh timer.
export function newFullExamAttempt(test: Test, section: Section, fullExamId: string): Attempt {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    testId: test.id,
    testTitle: test.title,
    section,
    mode: 'exam',
    fullExamId,
    createdAt: now,
    updatedAt: now,
    session: createSession(test, { section, mode: 'exam', timerEnabled: true }),
    result: null
  }
}
