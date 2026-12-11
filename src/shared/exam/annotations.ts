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

export interface TextSegment {
  text: string
  start: number
  annotationIds: string[]
}

const touches = (a: Annotation, start: number, end: number): boolean =>
  a.start <= end && start <= a.end

/** Adds a highlight, folding it together with any highlight it overlaps or touches. Notes are kept as they are. */
export function addHighlight(list: Annotation[], added: Annotation): Annotation[] {
  if (added.kind !== 'highlight') return [...list, added]
  let { start, end } = added
  const kept: Annotation[] = []
  for (const a of list) {
    if (a.kind === 'highlight' && a.blockId === added.blockId && touches(a, start, end)) {
      start = Math.min(start, a.start)
      end = Math.max(end, a.end)
    } else {
      kept.push(a)
    }
  }
  return [...kept, { ...added, start, end }]
}

/** Removes the given range from highlights in a block, trimming or splitting the ones it cuts. */
export function clearRange(
  list: Annotation[],
  blockId: string,
  start: number,
  end: number
): Annotation[] {
  return list.flatMap((a) => {
    const overlaps =
      a.kind === 'highlight' && a.blockId === blockId && a.start < end && a.end > start
    if (!overlaps) return [a]
    const rest: Annotation[] = []
    if (a.start < start) rest.push({ ...a, end: start })
    if (a.end > end) rest.push({ ...a, id: `${a.id}:${end}`, start: end })
    return rest
  })
}

export function segmentText(text: string, anns: Annotation[]): TextSegment[] {
  const cuts = new Set([0, text.length])
  for (const a of anns) {
    cuts.add(Math.min(a.start, text.length))
    cuts.add(Math.min(a.end, text.length))
  }
  const points = [...cuts].sort((x, y) => x - y)
  const segments: TextSegment[] = []
  for (let i = 0; i < points.length - 1; i++) {
    const [start, end] = [points[i], points[i + 1]]
    segments.push({
      text: text.slice(start, end),
      start,
      annotationIds: anns.filter((a) => a.start <= start && a.end >= end).map((a) => a.id)
    })
  }
  return segments
}

/** Ids whose range changed count as removed and added, so the result can be replayed as plain add/remove actions. */
export function diffAnnotations(
  before: Annotation[],
  after: Annotation[]
): { removedIds: string[]; added: Annotation[] } {
  const same = (a: Annotation, b: Annotation): boolean =>
    a.id === b.id && a.start === b.start && a.end === b.end
  const added = after.filter((a) => !before.some((b) => same(a, b)))
  const removedIds = before.filter((b) => !after.some((a) => same(a, b))).map((b) => b.id)
  return { removedIds, added }
}
