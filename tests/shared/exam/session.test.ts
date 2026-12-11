import { describe, expect, it } from 'vitest'
import { buildResult } from '../../../src/shared/attempts'
import type { Test } from '../../../src/shared/content/schema'
import { annotationSchema } from '../../../src/shared/exam/annotations'
import {
  createSession,
  questionLocation,
  sessionReducer,
  sessionStateSchema,
  type SessionAction,
  type SessionState
} from '../../../src/shared/exam/session'

function makeTest(kind: 'academic' | 'general' = 'academic', sizes = [13, 13, 14]): Test {
  let next = 1
  const passages = sizes.map((size, i) => ({
    id: `p${i + 1}`,
    title: `Passage ${i + 1}`,
    blocks: [],
    groups: [
      {
        id: `g${i + 1}`,
        type: 'tfng' as const,
        instructions: 'Choose.',
        questions: Array.from({ length: size }, () => ({
          number: next++,
          statement: 's',
          answer: 'TRUE' as const
        }))
      }
    ]
  }))
  return { formatVersion: 1, id: 't', title: 'T', kind, reading: { passages } }
}

const test = makeTest()

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze)
    Object.freeze(value)
  }
  return value
}

function run(s: SessionState, ...actions: SessionAction[]): SessionState {
  return actions.reduce((state, a) => sessionReducer(test, state, a), s)
}

const exam = (): SessionState => createSession(test, { section: 'reading', mode: 'exam' })
const practice = (partIds?: string[], timerEnabled = true): SessionState =>
  createSession(test, { section: 'reading', mode: 'practice', partIds, timerEnabled })

describe('createSession', () => {
  it('sets up an exam with all passages and one hour', () => {
    const s = exam()
    expect(s.partIds).toEqual(['p1', 'p2', 'p3'])
    expect(s.timeLimitMs).toBe(3_600_000)
    expect(s.remainingMs).toBe(3_600_000)
    expect(s.status).toBe('ready')
    expect(s.currentQuestion).toBe(1)
  })

  it('scales the practice timer by passage count', () => {
    expect(practice(['p1', 'p2']).timeLimitMs).toBe(2_400_000)
    expect(practice(['p1', 'p2'], false).timeLimitMs).toBeNull()
  })

  it('defaults practice to all passages, keeps test order, rejects unknown ids', () => {
    expect(practice().partIds).toEqual(['p1', 'p2', 'p3'])
    expect(practice(['p3', 'p2']).partIds).toEqual(['p2', 'p3'])
    expect(practice(['p2']).currentQuestion).toBe(14)
    expect(() => practice(['nope'])).toThrow()
  })
})

describe('timer and status', () => {
  it('ticks only while running', () => {
    const s = exam()
    expect(run(s, { type: 'tick', deltaMs: 1000 }).remainingMs).toBe(3_600_000)
    expect(run(s, { type: 'start' }, { type: 'tick', deltaMs: 1000 }).remainingMs).toBe(3_599_000)
  })

  it('submits an exam when time runs out', () => {
    const s = run(exam(), { type: 'start' }, { type: 'tick', deltaMs: 4_000_000 })
    expect(s.status).toBe('submitted')
    expect(s.remainingMs).toBe(0)
  })

  it('lets practice go into overtime', () => {
    const s = run(practice(['p1']), { type: 'start' }, { type: 'tick', deltaMs: 1_300_000 })
    expect(s.status).toBe('running')
    expect(s.remainingMs).toBe(-100_000)
  })

  it('ignores pause and checkPart in exam mode', () => {
    const s = run(exam(), { type: 'start' })
    expect(run(s, { type: 'pause' }).status).toBe('running')
    expect(run(s, { type: 'checkPart', partId: 'p1' }).checkedPartIds).toEqual([])
  })

  it('pauses and resumes in practice', () => {
    const s = run(practice(), { type: 'start' }, { type: 'pause' })
    expect(s.status).toBe('paused')
    expect(run(s, { type: 'resume' }).status).toBe('running')
  })

  it('restore pauses a running session without touching time', () => {
    const running = run(exam(), { type: 'start' }, { type: 'tick', deltaMs: 5000 })
    const restored = run(running, { type: 'restore' })
    expect(restored.status).toBe('paused')
    expect(restored.remainingMs).toBe(running.remainingMs)
    expect(run(restored, { type: 'resume' }).status).toBe('running')
    expect(run(exam(), { type: 'restore' }).status).toBe('ready')
  })

  it('allows submitting from ready', () => {
    expect(run(exam(), { type: 'submit' }).status).toBe('submitted')
  })
})

describe('answers and navigation', () => {
  it('stores, clears and ignores answers', () => {
    const s = run(exam(), { type: 'start' }, { type: 'answer', number: 1, value: 'TRUE' })
    expect(s.responses).toEqual({ 1: 'TRUE' })
    expect(run(s, { type: 'answer', number: 1, value: null }).responses).toEqual({})
    expect(run(s, { type: 'answer', number: 1, value: '  ' }).responses).toEqual({})
    const done = run(s, { type: 'submit' }, { type: 'answer', number: 2, value: 'TRUE' })
    expect(done.responses).toEqual({ 1: 'TRUE' })
  })

  it('ignores answers in checked passages and unselected passages', () => {
    const started = run(practice(['p1']), { type: 'start' })
    const stored = run(started, { type: 'answer', number: 2, value: 'TRUE' })
    expect(stored.responses).toEqual({ 2: 'TRUE' })
    const checked = run(stored, { type: 'checkPart', partId: 'p1' })
    expect(checked.checkedPartIds).toEqual(['p1'])
    expect(run(checked, { type: 'answer', number: 1, value: 'TRUE' })).toBe(checked)
    expect(run(started, { type: 'answer', number: 20, value: 'TRUE' })).toBe(started)
  })

  it('navigates by question and passage', () => {
    const s = run(exam(), { type: 'goToQuestion', number: 15 })
    expect(s.currentPartIndex).toBe(1)
    expect(s.currentQuestion).toBe(15)
    expect(run(s, { type: 'goToQuestion', number: 99 })).toBe(s)
    const p3 = run(s, { type: 'goToPart', index: 2 })
    expect(p3.currentQuestion).toBe(27)
  })

  it('indexes passages within the selection', () => {
    const s = run(practice(['p2', 'p3']), { type: 'goToQuestion', number: 30 })
    expect(s.currentPartIndex).toBe(1)
  })

  it('toggles flags and manages annotations', () => {
    const note = { id: 'a1', blockId: 'b1', start: 0, end: 3, kind: 'note' as const }
    let s = run(exam(), { type: 'start' }, { type: 'toggleFlag', number: 4 })
    expect(s.flagged).toEqual([4])
    s = run(s, { type: 'toggleFlag', number: 4 })
    expect(s.flagged).toEqual([])
    s = run(
      s,
      { type: 'addAnnotation', annotation: note },
      { type: 'setNote', id: 'a1', note: 'x' }
    )
    expect(s.annotations[0].note).toBe('x')
    expect(run(s, { type: 'removeAnnotation', id: 'a1' }).annotations).toEqual([])
  })
})

describe('edge cases', () => {
  const note = { id: 'a1', blockId: 'b1', start: 0, end: 3, kind: 'note' as const }
  const running = (): SessionState => run(exam(), { type: 'start' })
  const edits: SessionAction[] = [
    { type: 'answer', number: 1, value: 'TRUE' },
    { type: 'toggleFlag', number: 1 },
    { type: 'addAnnotation', annotation: note }
  ]

  it('ignores edits unless running', () => {
    const paused = run(practice(), { type: 'start' }, { type: 'pause' })
    for (const s of [exam(), paused, run(running(), { type: 'submit' })]) {
      for (const a of edits) expect(run(s, a)).toBe(s)
    }
    const withNote = run(running(), { type: 'addAnnotation', annotation: note })
    const pausedNote = run(
      practice(),
      { type: 'start' },
      { type: 'addAnnotation', annotation: note },
      { type: 'pause' }
    )
    expect(withNote.annotations).toHaveLength(1)
    expect(run(pausedNote, { type: 'removeAnnotation', id: 'a1' })).toBe(pausedNote)
    expect(run(pausedNote, { type: 'setNote', id: 'a1', note: 'x' })).toBe(pausedNote)
  })

  it('ignores flags outside the selection', () => {
    const s = run(practice(['p1']), { type: 'start' })
    expect(run(s, { type: 'toggleFlag', number: 30 })).toBe(s)
  })

  it('ignores duplicate annotation ids', () => {
    const s = run(running(), { type: 'addAnnotation', annotation: note })
    expect(run(s, { type: 'addAnnotation', annotation: { ...note, end: 5 } })).toBe(s)
  })

  it('ignores non-positive tick deltas', () => {
    const s = running()
    expect(run(s, { type: 'tick', deltaMs: 0 })).toBe(s)
    expect(run(s, { type: 'tick', deltaMs: -5 })).toBe(s)
  })

  it('rejects empty or inverted annotation ranges', () => {
    expect(annotationSchema.safeParse(note).success).toBe(true)
    expect(annotationSchema.safeParse({ ...note, end: 0 }).success).toBe(false)
    expect(annotationSchema.safeParse({ ...note, start: -1 }).success).toBe(false)
  })

  it('throws on an empty passage selection', () => {
    expect(() => practice([])).toThrow()
  })

  it('restore keeps progress', () => {
    const s = run(
      running(),
      { type: 'answer', number: 1, value: 'TRUE' },
      { type: 'toggleFlag', number: 2 },
      { type: 'addAnnotation', annotation: note },
      { type: 'tick', deltaMs: 1000 },
      { type: 'restore' }
    )
    expect(s.responses).toEqual({ 1: 'TRUE' })
    expect(s.flagged).toEqual([2])
    expect(s.annotations).toEqual([note])
    expect(s.remainingMs).toBe(3_599_000)
  })

  it('does not mutate its input', () => {
    const frozen = deepFreeze(running())
    const actions: SessionAction[] = [
      { type: 'answer', number: 1, value: 'TRUE' },
      { type: 'toggleFlag', number: 1 },
      { type: 'addAnnotation', annotation: note },
      { type: 'tick', deltaMs: 10 },
      { type: 'goToQuestion', number: 20 },
      { type: 'submit' }
    ]
    for (const a of actions) expect(() => run(frozen, a)).not.toThrow()
    expect(run(frozen, actions[0]).responses).toEqual({ 1: 'TRUE' })
    expect(run(frozen, actions[1]).flagged).toEqual([1])
  })
})

describe('questionLocation', () => {
  it('finds the passage and group', () => {
    expect(questionLocation(test, 'reading', 15)).toEqual({ partIndex: 1, groupId: 'g2' })
    expect(questionLocation(test, 'reading', 41)).toBeNull()
  })
})

describe('sessionStateSchema', () => {
  it('accepts a JSON round trip and rejects junk', () => {
    const s = run(exam(), { type: 'start' }, { type: 'answer', number: 1, value: 'TRUE' })
    expect(s.responses).toEqual({ 1: 'TRUE' })
    expect(sessionStateSchema.safeParse(JSON.parse(JSON.stringify(s))).success).toBe(true)
    expect(sessionStateSchema.safeParse({ any: 'thing' }).success).toBe(false)
  })
})

describe('buildResult', () => {
  const allTrue = (s: SessionState): SessionState =>
    Array.from({ length: 40 }, (_, i) => i + 1).reduce<SessionState>(
      (state, n) => sessionReducer(test, state, { type: 'answer', number: n, value: 'TRUE' }),
      sessionReducer(test, s, { type: 'start' })
    )

  it('uses the band table matching the test kind in exam mode', () => {
    expect(buildResult(test, allTrue(exam()))).toEqual({ raw: 40, total: 40, band: 9 })
    const general = makeTest('general')
    const s = sessionReducer(
      general,
      createSession(general, { section: 'reading', mode: 'exam' }),
      { type: 'start' }
    )
    const answered = sessionReducer(general, s, { type: 'answer', number: 1, value: 'TRUE' })
    expect(buildResult(general, answered).band).toBe(1)
  })

  it('gives no band for a partial practice', () => {
    const s = run(practice(['p1']), { type: 'start' }, { type: 'answer', number: 1, value: 'TRUE' })
    expect(buildResult(test, s)).toEqual({ raw: 1, total: 13, band: null })
  })

  it('gives a band for a full practice', () => {
    expect(buildResult(test, allTrue(practice())).band).toBe(9)
  })
})
