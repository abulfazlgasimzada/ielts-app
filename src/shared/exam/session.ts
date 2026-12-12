import { z } from 'zod'
import {
  ESSAY_MAX_CHARS,
  LISTENING_REVIEW_MS,
  PRACTICE_MS_PER_PART_LISTENING,
  PRACTICE_MS_PER_PASSAGE,
  PRACTICE_MS_WRITING,
  READING_EXAM_TIME_MS,
  WRITING_EXAM_TIME_MS
} from '../config'
import { sectionParts, type Section } from '../content/parts'
import type { Test, WritingTask } from '../content/schema'
import { groupNumbers, partNumbers } from '../content/validate'
import type { Responses } from '../scoring/score'
import { annotationSchema, type Annotation } from './annotations'

export type SessionStatus = 'ready' | 'running' | 'paused' | 'submitted'

const audioStateSchema = z.object({
  partIndex: z.number().int().nonnegative(),
  positionMs: z.number().finite().nonnegative(),
  finished: z.boolean()
})

export const sessionStateSchema = z.object({
  section: z.enum(['reading', 'listening', 'writing']),
  mode: z.enum(['practice', 'exam']),
  partIds: z.array(z.string()),
  status: z.enum(['ready', 'running', 'paused', 'submitted']),
  timeLimitMs: z.number().nullable(),
  remainingMs: z.number().nullable(),
  responses: z.record(z.string(), z.string()),
  flagged: z.array(z.number()),
  checkedPartIds: z.array(z.string()),
  currentPartIndex: z.number().int().nonnegative(),
  currentQuestion: z.number().nullable(),
  annotations: z.array(annotationSchema),
  audio: audioStateSchema.nullable()
})

export interface SessionState {
  section: Section
  mode: 'practice' | 'exam'
  partIds: string[]
  status: SessionStatus
  timeLimitMs: number | null
  remainingMs: number | null
  responses: Responses
  flagged: number[]
  checkedPartIds: string[]
  currentPartIndex: number
  currentQuestion: number | null
  annotations: Annotation[]
  audio: z.infer<typeof audioStateSchema> | null
}

export type SessionAction =
  | { type: 'start' }
  | { type: 'tick'; deltaMs: number }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'answer'; number: number; value: string | null }
  | { type: 'toggleFlag'; number: number }
  | { type: 'goToPart'; index: number }
  | { type: 'goToQuestion'; number: number }
  | { type: 'checkPart'; partId: string }
  | { type: 'submit' }
  | { type: 'addAnnotation'; annotation: Annotation }
  | { type: 'removeAnnotation'; id: string }
  | { type: 'setNote'; id: string; note: string }
  | { type: 'audioProgress'; partIndex: number; positionMs: number }
  | { type: 'audioEnded' }
  | { type: 'restore' }

export function createSession(
  test: Test,
  opts: {
    section: Section
    mode: 'practice' | 'exam'
    partIds?: string[]
    timerEnabled?: boolean
  }
): SessionState {
  const all = sectionParts(test, opts.section)
  const wanted = opts.mode === 'exam' ? undefined : opts.partIds
  if (wanted) {
    const unknown = wanted.find((id) => !all.some((p) => p.id === id))
    if (unknown !== undefined) throw new Error(`Unknown part id: ${unknown}`)
  }
  const chosen = wanted ? all.filter((p) => wanted.includes(p.id)) : all
  if (chosen.length === 0) throw new Error('No parts selected')

  const listening = opts.section === 'listening'
  const writing = opts.section === 'writing'
  const ids = chosen.map((p) => p.id)
  let timeLimitMs: number | null = null
  if (opts.mode === 'exam') {
    if (writing) timeLimitMs = WRITING_EXAM_TIME_MS
    else timeLimitMs = listening ? listeningExamLimitMs(test, ids) : READING_EXAM_TIME_MS
  } else if (opts.timerEnabled) {
    if (writing) {
      timeLimitMs = writingTasks(test, ids).reduce(
        (sum, t) => sum + PRACTICE_MS_WRITING[t.number],
        0
      )
    } else {
      const perPart = listening ? PRACTICE_MS_PER_PART_LISTENING : PRACTICE_MS_PER_PASSAGE
      timeLimitMs = chosen.length * perPart
    }
  }

  return {
    section: opts.section,
    mode: opts.mode,
    partIds: chosen.map((p) => p.id),
    status: 'ready',
    timeLimitMs,
    remainingMs: timeLimitMs,
    responses: {},
    flagged: [],
    checkedPartIds: [],
    currentPartIndex: 0,
    currentQuestion: partNumbers(chosen[0])[0] ?? null,
    annotations: [],
    audio: listening ? { partIndex: 0, positionMs: 0, finished: false } : null
  }
}

function writingTasks(test: Test, partIds: string[]): WritingTask[] {
  return (test.writing?.tasks ?? []).filter((t) => partIds.includes(t.id))
}

function listeningExamLimitMs(test: Test, partIds: string[]): number {
  const parts = test.listening?.parts ?? []
  const audioMs = parts
    .filter((p) => partIds.includes(p.id))
    .reduce((sum, p) => sum + p.audio.durationSec * 1000, 0)
  return audioMs + LISTENING_REVIEW_MS
}

export function inReview(s: SessionState): boolean {
  return s.mode === 'exam' && s.audio?.finished === true
}

export function questionLocation(
  test: Test,
  section: Section,
  n: number
): { partIndex: number; groupId: string } | null {
  const parts = sectionParts(test, section)
  for (const [partIndex, part] of parts.entries()) {
    const group = part.groups.find((g) => groupNumbers(g).includes(n))
    if (group) return { partIndex, groupId: group.id }
  }
  return null
}

function selectedIndexOf(test: Test, s: SessionState, n: number): number {
  return s.partIds.findIndex((id) => {
    const part = sectionParts(test, s.section).find((p) => p.id === id)
    return part !== undefined && partNumbers(part).includes(n)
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
  if (s.section === 'writing') return answerEssay(test, s, n, value)
  const index = selectedIndexOf(test, s, n)
  if (index === -1) return s
  if (s.mode === 'practice' && s.checkedPartIds.includes(s.partIds[index])) return s
  const { [n]: _removed, ...rest } = s.responses
  void _removed
  if (value === null || value.trim() === '') return { ...s, responses: rest }
  return { ...s, responses: { ...rest, [n]: value } }
}

// Essays are keyed by task number; whitespace-only text counts as empty.
function answerEssay(test: Test, s: SessionState, n: number, value: string | null): SessionState {
  if (!writingTasks(test, s.partIds).some((t) => t.number === n)) return s
  const { [n]: _removed, ...rest } = s.responses
  void _removed
  if (value === null || value.trim() === '') return { ...s, responses: rest }
  return { ...s, responses: { ...rest, [n]: value.slice(0, ESSAY_MAX_CHARS) } }
}

function goToPart(test: Test, s: SessionState, index: number): SessionState {
  const part = sectionParts(test, s.section).find((p) => p.id === s.partIds[index])
  if (!part) return s
  return withPracticeAudio(
    { ...s, currentPartIndex: index, currentQuestion: partNumbers(part)[0] ?? null },
    index
  )
}

// In practice the audio follows the selected part and starts from the beginning.
function withPracticeAudio(s: SessionState, index: number): SessionState {
  if (s.mode !== 'practice' || !s.audio || s.audio.partIndex === index) return s
  return { ...s, audio: { partIndex: index, positionMs: 0, finished: false } }
}

function partDurationMs(test: Test, s: SessionState, partIndex: number): number | null {
  const part = test.listening?.parts.find((p) => p.id === s.partIds[partIndex])
  return part ? part.audio.durationSec * 1000 : null
}

function audioProgress(
  test: Test,
  s: SessionState,
  partIndex: number,
  positionMs: number
): SessionState {
  if (s.status !== 'running' || !s.audio || s.audio.finished) return s
  // a late report from the part we just left must not overwrite the new part
  if (partIndex !== s.audio.partIndex) return s
  if (!Number.isFinite(positionMs) || positionMs < 0) return s
  const max = partDurationMs(test, s, s.audio.partIndex)
  return {
    ...s,
    audio: { ...s.audio, positionMs: max === null ? positionMs : Math.min(positionMs, max) }
  }
}

function audioEnded(test: Test, s: SessionState): SessionState {
  if (s.status !== 'running' || !s.audio || s.audio.finished) return s
  if (s.mode === 'practice') {
    const end = partDurationMs(test, s, s.audio.partIndex) ?? 0
    return { ...s, audio: { ...s.audio, positionMs: end } }
  }
  const next = s.audio.partIndex + 1
  if (next >= s.partIds.length) return { ...s, audio: { ...s.audio, finished: true } }
  const audio = { partIndex: next, positionMs: 0, finished: false }
  // leave the view alone if the student is reading another part
  if (s.currentPartIndex !== s.audio.partIndex) return { ...s, audio }
  return { ...goToPart(test, s, next), audio }
}

function goToQuestion(test: Test, s: SessionState, n: number): SessionState {
  const index = selectedIndexOf(test, s, n)
  if (index === -1) return s
  return withPracticeAudio({ ...s, currentPartIndex: index, currentQuestion: n }, index)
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
    case 'audioProgress':
      return audioProgress(test, s, a.partIndex, a.positionMs)
    case 'audioEnded':
      return audioEnded(test, s)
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
    case 'goToPart':
      return goToPart(test, s, a.index)
    case 'goToQuestion':
      return goToQuestion(test, s, a.number)
    case 'checkPart':
      if (s.section === 'writing') return s
      if (s.mode !== 'practice' || !s.partIds.includes(a.partId)) return s
      if (s.checkedPartIds.includes(a.partId)) return s
      return { ...s, checkedPartIds: [...s.checkedPartIds, a.partId] }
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
