import { z } from 'zod'

export const annotationSchema = z
  .object({
    id: z.string(),
    blockId: z.string(),
    start: z.number().int().nonnegative(),
    end: z.number().int().nonnegative(),
    kind: z.enum(['highlight', 'note']),
    note: z.string().optional()
  })
  .refine((a) => a.end > a.start, { message: 'end must be after start' })

export type Annotation = z.infer<typeof annotationSchema>
