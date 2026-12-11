import { z } from 'zod'
import type { Test } from './content/schema'
import { isReadingExamEligible } from './content/validate'
import { sessionStateSchema, type SessionState } from './exam/session'
import { rawToBand } from './scoring/bands'
import { scoreResponses } from './scoring/score'

const attemptResultSchema = z.object({
  raw: z.number(),
  total: z.number(),
  band: z.number().nullable()
})

export const attemptSchema = z.object({
  id: z.string(),
  testId: z.string(),
  testTitle: z.string(),
  section: z.literal('reading'),
  mode: z.enum(['practice', 'exam']),
  createdAt: z.string(),
  updatedAt: z.string(),
  session: sessionStateSchema,
  result: attemptResultSchema.nullable()
})

export type Attempt = Omit<z.infer<typeof attemptSchema>, 'session'> & { session: SessionState }
export type AttemptResult = z.infer<typeof attemptResultSchema>
export type AttemptSummary = Omit<Attempt, 'session'>

export function buildResult(test: Test, s: SessionState): AttemptResult {
  const passages = (test.reading?.passages ?? []).filter((p) => s.passageIds.includes(p.id))
  const { raw, total } = scoreResponses(passages, s.responses)
  const coversAll =
    isReadingExamEligible(test) && s.passageIds.length === test.reading?.passages.length
  const table = test.kind === 'general' ? 'reading-general' : 'reading-academic'
  const band = s.mode === 'exam' || coversAll ? rawToBand(raw, table) : null
  return { raw, total, band }
}
