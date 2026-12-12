import { z } from 'zod'
import type { Test } from './content/schema'
import { sectionParts } from './content/parts'
import { isListeningExamEligible, isReadingExamEligible } from './content/validate'
import { sessionStateSchema, type SessionState } from './exam/session'
import { ESSAY_MAX_CHARS } from './config'
import { rawToBand } from './scoring/bands'
import { scoreResponses } from './scoring/score'
import { writingGradeSchema } from './writing'

const attemptResultSchema = z.object({
  raw: z.number(),
  total: z.number(),
  band: z.number().nullable()
})

export const attemptSchema = z
  .object({
    id: z.string(),
    testId: z.string(),
    testTitle: z.string(),
    section: z.enum(['reading', 'listening', 'writing']),
    mode: z.enum(['practice', 'exam']),
    fullExamId: z
      .string()
      .regex(/^[A-Za-z0-9-]{1,64}$/)
      .optional(),
    createdAt: z.string(),
    updatedAt: z.string(),
    session: sessionStateSchema,
    result: attemptResultSchema.nullable(),
    grades: z.partialRecord(z.enum(['1', '2']), writingGradeSchema).optional()
  })
  .superRefine((attempt, ctx) => {
    if (attempt.section !== 'writing') return
    for (const [key, text] of Object.entries(attempt.session.responses)) {
      if (text.length > ESSAY_MAX_CHARS) {
        ctx.addIssue({
          code: 'custom',
          path: ['session', 'responses', key],
          message: `Essay is longer than ${ESSAY_MAX_CHARS} characters`
        })
      }
    }
  })

export type Attempt = Omit<z.infer<typeof attemptSchema>, 'session'> & { session: SessionState }
export type AttemptResult = z.infer<typeof attemptResultSchema>
export type AttemptSummary = Omit<Attempt, 'session'>

export function buildResult(test: Test, s: SessionState): AttemptResult {
  if (s.section === 'writing') return { raw: 0, total: 0, band: null }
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
