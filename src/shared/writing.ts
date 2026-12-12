import { z } from 'zod'

const bandSchema = z
  .number()
  .min(0)
  .max(9)
  .refine((n) => Number.isInteger(n * 2), 'Band must be in steps of 0.5')

const criterionSchema = z.object({
  band: bandSchema,
  comment: z.string().max(2000)
})

export const writingGradeSchema = z.object({
  model: z.string(),
  gradedAt: z.string(),
  wordCount: z.number().int().nonnegative(),
  taskResponse: criterionSchema,
  coherence: criterionSchema,
  lexical: criterionSchema,
  grammar: criterionSchema,
  strengths: z.array(z.string()).max(6),
  improvements: z.array(z.string()).max(6)
})

export type CriterionGrade = z.infer<typeof criterionSchema>
export type WritingGrade = z.infer<typeof writingGradeSchema>

export function countEssayWords(text: string): number {
  return text.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length
}

export function roundHalf(x: number): number {
  return Math.round(x * 2) / 2
}

export function taskBand(g: WritingGrade): number {
  const sum = g.taskResponse.band + g.coherence.band + g.lexical.band + g.grammar.band
  return roundHalf(sum / 4)
}

export function writingBand(
  t1: WritingGrade | undefined,
  t2: WritingGrade | undefined
): number | null {
  if (!t1 || !t2) return null
  return roundHalf((taskBand(t1) + 2 * taskBand(t2)) / 3)
}
