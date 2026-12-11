import { z } from 'zod'

export const annotationSchema = z.object({
  id: z.string(),
  blockId: z.string(),
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
  kind: z.enum(['highlight', 'note']),
  note: z.string().optional()
})

export type Annotation = z.infer<typeof annotationSchema>
