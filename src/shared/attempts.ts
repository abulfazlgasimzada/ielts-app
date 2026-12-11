import { z } from 'zod'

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
  session: z.unknown(),
  result: attemptResultSchema.nullable()
})

export type Attempt = z.infer<typeof attemptSchema>
export type AttemptResult = z.infer<typeof attemptResultSchema>
export type AttemptSummary = Omit<Attempt, 'session'>
