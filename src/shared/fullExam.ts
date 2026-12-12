import type { AttemptSummary } from './attempts'
import type { Section } from './content/parts'
import { roundHalf } from './writing'

export type FullExamStage = 'listening' | 'reading' | 'writing' | 'done'

const ORDER: Section[] = ['listening', 'reading', 'writing']

export function fullExamAttempts(
  list: AttemptSummary[],
  fullExamId: string
): Partial<Record<Section, AttemptSummary>> {
  const out: Partial<Record<Section, AttemptSummary>> = {}
  for (const a of list) {
    if (a.fullExamId !== fullExamId) continue
    const have = out[a.section]
    // a submitted attempt wins, then the newest one
    if (!have) out[a.section] = a
    else if (!!a.result !== !!have.result) {
      if (a.result) out[a.section] = a
    } else if (a.createdAt > have.createdAt) out[a.section] = a
  }
  return out
}

export function fullExamStage(attempts: Partial<Record<Section, AttemptSummary>>): {
  stage: FullExamStage
  inProgress: AttemptSummary | null
} {
  for (const section of ORDER) {
    const a = attempts[section]
    if (!a) return { stage: section, inProgress: null }
    if (!a.result) return { stage: section, inProgress: a }
  }
  return { stage: 'done', inProgress: null }
}

// Ids of full exams that still have a section to do, newest first.
export function pendingFullExams(list: AttemptSummary[]): string[] {
  const latest = new Map<string, string>()
  for (const a of list) {
    if (!a.fullExamId) continue
    const seen = latest.get(a.fullExamId)
    if (!seen || a.createdAt > seen) latest.set(a.fullExamId, a.createdAt)
  }
  return [...latest.keys()]
    .filter((id) => fullExamStage(fullExamAttempts(list, id)).stage !== 'done')
    .sort((x, y) => latest.get(y)!.localeCompare(latest.get(x)!))
}

export function overallBand(l: number | null, r: number | null, w: number | null): number | null {
  if (l === null || r === null || w === null) return null
  return roundHalf((l + r + w) / 3)
}
