import { z } from 'zod'
import { PRACTICE_MS_PER_PASSAGE, READING_EXAM_TIME_MS } from '../config'
import type { Passage, Test } from '../content/schema'
import { groupNumbers, passageNumbers } from '../content/validate'
import type { Responses } from '../scoring/score'
import { annotationSchema, type Annotation } from './annotations'

export type SessionStatus = 'ready' | 'running' | 'paused' | 'submitted'

export const sessionStateSchema = z.object({
  mode: z.enum(['practice', 'exam']),
  passageIds: z.array(z.string()),
  status: z.enum(['ready', 'running', 'paused', 'submitted']),
  timeLimitMs: z.number().nullable(),
  remainingMs: z.number().nullable(),
  responses: z.record(z.string(), z.string()),
  flagged: z.array(z.number()),
  checkedPassageIds: z.array(z.string()),
  currentPassageIndex: z.number().int().nonnegative(),
  currentQuestion: z.number().nullable(),
  annotations: z.array(annotationSchema)
})

export interface SessionState {
  mode: 'practice' | 'exam'
  passageIds: string[]
  status: SessionStatus
  timeLimitMs: number | null
  remainingMs: number | null
  responses: Responses
  flagged: number[]
  checkedPassageIds: string[]
  currentPassageIndex: number
  currentQuestion: number | null
  annotations: Annotation[]
}

export type SessionAction =
  | { type: 'start' }
  | { type: 'tick'; deltaMs: number }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'answer'; number: number; value: string | null }
  | { type: 'toggleFlag'; number: number }
  | { type: 'goToPassage'; index: number }
  | { type: 'goToQuestion'; number: number }
  | { type: 'checkPassage'; passageId: string }
  | { type: 'submit' }
  | { type: 'addAnnotation'; annotation: Annotation }
  | { type: 'removeAnnotation'; id: string }
  | { type: 'setNote'; id: string; note: string }
  | { type: 'restore' }

function readingPassages(test: Test): Passage[] {
  return test.reading?.passages ?? []
}

export function createSession(
  test: Test,
  opts: { mode: 'practice' | 'exam'; passageIds?: string[]; timerEnabled?: boolean }
): SessionState {
  const all = readingPassages(test)
  const wanted = opts.mode === 'exam' ? undefined : opts.passageIds
  if (wanted) {
    const unknown = wanted.find((id) => !all.some((p) => p.id === id))
    if (unknown !== undefined) throw new Error(`Unknown passage id: ${unknown}`)
  }
  const chosen = wanted ? all.filter((p) => wanted.includes(p.id)) : all
  if (chosen.length === 0) throw new Error('No passages selected')

  let timeLimitMs: number | null = null
  if (opts.mode === 'exam') timeLimitMs = READING_EXAM_TIME_MS
  else if (opts.timerEnabled) timeLimitMs = chosen.length * PRACTICE_MS_PER_PASSAGE

  return {
    mode: opts.mode,
    passageIds: chosen.map((p) => p.id),
    status: 'ready',
    timeLimitMs,
    remainingMs: timeLimitMs,
    responses: {},
    flagged: [],
    checkedPassageIds: [],
    currentPassageIndex: 0,
    currentQuestion: passageNumbers(chosen[0])[0] ?? null,
    annotations: []
  }
}

export function questionLocation(
  test: Test,
  n: number
): { passageIndex: number; groupId: string } | null {
  const passages = readingPassages(test)
  for (const [passageIndex, passage] of passages.entries()) {
    const group = passage.groups.find((g) => groupNumbers(g).includes(n))
    if (group) return { passageIndex, groupId: group.id }
  }
  return null
}

function selectedIndexOf(test: Test, s: SessionState, n: number): number {
  return s.passageIds.findIndex((id) => {
    const passage = readingPassages(test).find((p) => p.id === id)
    return passage !== undefined && passageNumbers(passage).includes(n)
  })
}

function tick(s: SessionState, deltaMs: number): SessionState {
  if (s.status !== 'running' || s.remainingMs === null || deltaMs <= 0) return s
  const remainingMs = s.remainingMs - deltaMs
  if (s.mode === 'exam' && remainingMs <= 0) return { ...s, remainingMs: 0, status: 'submitted' }
  return { ...s, remainingMs }
}

function answer(test: Test, s: SessionState, n: number, value: string | null): SessionState {
  if (s.status !== 'running') return s
  const index = selectedIndexOf(test, s, n)
  if (index === -1) return s
  if (s.mode === 'practice' && s.checkedPassageIds.includes(s.passageIds[index])) return s
  const { [n]: _removed, ...rest } = s.responses
  void _removed
  if (value === null || value.trim() === '') return { ...s, responses: rest }
  return { ...s, responses: { ...rest, [n]: value } }
}

function goToPassage(test: Test, s: SessionState, index: number): SessionState {
  const passage = readingPassages(test).find((p) => p.id === s.passageIds[index])
  if (!passage) return s
  return {
    ...s,
    currentPassageIndex: index,
    currentQuestion: passageNumbers(passage)[0] ?? null
  }
}

function goToQuestion(test: Test, s: SessionState, n: number): SessionState {
  const index = selectedIndexOf(test, s, n)
  if (index === -1) return s
  return { ...s, currentPassageIndex: index, currentQuestion: n }
}

export function sessionReducer(test: Test, s: SessionState, a: SessionAction): SessionState {
  switch (a.type) {
    case 'start':
      return s.status === 'ready' ? { ...s, status: 'running' } : s
    case 'tick':
      return tick(s, a.deltaMs)
    case 'pause':
      return s.mode === 'practice' && s.status === 'running' ? { ...s, status: 'paused' } : s
    case 'resume':
      return s.status === 'paused' ? { ...s, status: 'running' } : s
    case 'restore':
      return s.status === 'running' ? { ...s, status: 'paused' } : s
    case 'answer':
      return answer(test, s, a.number, a.value)
    case 'toggleFlag':
      if (s.status !== 'running' || selectedIndexOf(test, s, a.number) === -1) return s
      return {
        ...s,
        flagged: s.flagged.includes(a.number)
          ? s.flagged.filter((n) => n !== a.number)
          : [...s.flagged, a.number]
      }
    case 'goToPassage':
      return goToPassage(test, s, a.index)
    case 'goToQuestion':
      return goToQuestion(test, s, a.number)
    case 'checkPassage':
      if (s.mode !== 'practice' || !s.passageIds.includes(a.passageId)) return s
      if (s.checkedPassageIds.includes(a.passageId)) return s
      return { ...s, checkedPassageIds: [...s.checkedPassageIds, a.passageId] }
    case 'submit':
      return s.status === 'submitted' ? s : { ...s, status: 'submitted' }
    case 'addAnnotation':
      if (s.status !== 'running' || s.annotations.some((x) => x.id === a.annotation.id)) return s
      return { ...s, annotations: [...s.annotations, a.annotation] }
    case 'removeAnnotation':
      if (s.status !== 'running') return s
      return { ...s, annotations: s.annotations.filter((x) => x.id !== a.id) }
    case 'setNote':
      if (s.status !== 'running') return s
      return {
        ...s,
        annotations: s.annotations.map((x) => (x.id === a.id ? { ...x, note: a.note } : x))
      }
  }
}
