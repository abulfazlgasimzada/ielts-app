import type { AttemptSummary } from '../../src/shared/attempts'

export function summary(over: Partial<AttemptSummary> = {}): AttemptSummary {
  return {
    id: 'a1',
    testId: 't1',
    testTitle: 'Test 1',
    section: 'reading',
    mode: 'exam',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T11:00:00.000Z',
    result: { raw: 30, total: 40, band: 7 },
    ...over
  }
}
