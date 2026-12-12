import { z } from 'zod'
import type { Test } from './content/schema'
import { sectionParts } from './content/parts'
import { isListeningExamEligible, isReadingExamEligible } from './content/validate'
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
  section: z.enum(['reading', 'listening', 'writing']),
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
  const all = sectionParts(test, s.section)
  const chosen = all.filter((p) => s.partIds.includes(p.id))
  const { raw, total } = scoreResponses(chosen, s.responses)
  const listening = s.section === 'listening'
  const eligible = listening ? isListeningExamEligible(test) : isReadingExamEligible(test)
  const coversAll = eligible && s.partIds.length === all.length
  const readingTable = test.kind === 'general' ? 'reading-general' : 'reading-academic'
  const table = listening ? 'listening' : readingTable
  const band = s.mode === 'exam' || coversAll ? rawToBand(raw, table) : null
  return { raw, total, band }
}
