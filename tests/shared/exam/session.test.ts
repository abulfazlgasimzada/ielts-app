import { describe, expect, it } from 'vitest'
import { buildResult } from '../../../src/shared/attempts'
import type { Test } from '../../../src/shared/content/schema'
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

function run(s: SessionState, ...actions: SessionAction[]): SessionState {
  return actions.reduce((state, a) => sessionReducer(test, state, a), s)
}

const exam = (): SessionState => createSession(test, { mode: 'exam' })
const practice = (passageIds?: string[], timerEnabled = true): SessionState =>
  createSession(test, { mode: 'practice', passageIds, timerEnabled })

describe('createSession', () => {
  it('sets up an exam with all passages and one hour', () => {
    const s = exam()
    expect(s.passageIds).toEqual(['p1', 'p2', 'p3'])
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
    expect(practice().passageIds).toEqual(['p1', 'p2', 'p3'])
    expect(practice(['p3', 'p2']).passageIds).toEqual(['p2', 'p3'])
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

  it('ignores pause and checkPassage in exam mode', () => {
    const s = run(exam(), { type: 'start' })
    expect(run(s, { type: 'pause' }).status).toBe('running')
    expect(run(s, { type: 'checkPassage', passageId: 'p1' }).checkedPassageIds).toEqual([])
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
    const s = run(practice(['p1']), { type: 'checkPassage', passageId: 'p1' })
    expect(run(s, { type: 'answer', number: 1, value: 'TRUE' }).responses).toEqual({})
    const other = run(practice(['p1']), { type: 'answer', number: 20, value: 'TRUE' })
    expect(other.responses).toEqual({})
  })

  it('navigates by question and passage', () => {
    const s = run(exam(), { type: 'goToQuestion', number: 15 })
    expect(s.currentPassageIndex).toBe(1)
    expect(s.currentQuestion).toBe(15)
    expect(run(s, { type: 'goToQuestion', number: 99 })).toBe(s)
    const p3 = run(s, { type: 'goToPassage', index: 2 })
    expect(p3.currentQuestion).toBe(27)
  })

  it('indexes passages within the selection', () => {
    const s = run(practice(['p2', 'p3']), { type: 'goToQuestion', number: 30 })
    expect(s.currentPassageIndex).toBe(1)
  })

  it('toggles flags and manages annotations', () => {
    const note = { id: 'a1', blockId: 'b1', start: 0, end: 3, kind: 'note' as const }
    let s = run(exam(), { type: 'toggleFlag', number: 4 })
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

describe('questionLocation', () => {
  it('finds the passage and group', () => {
    expect(questionLocation(test, 15)).toEqual({ passageIndex: 1, groupId: 'g2' })
    expect(questionLocation(test, 41)).toBeNull()
  })
})

describe('sessionStateSchema', () => {
  it('accepts a JSON round trip and rejects junk', () => {
    const s = run(exam(), { type: 'answer', number: 1, value: 'TRUE' })
    expect(sessionStateSchema.safeParse(JSON.parse(JSON.stringify(s))).success).toBe(true)
    expect(sessionStateSchema.safeParse({ any: 'thing' }).success).toBe(false)
  })
})

describe('buildResult', () => {
  const allTrue = (s: SessionState): SessionState =>
    Array.from({ length: 40 }, (_, i) => i + 1).reduce<SessionState>(
      (state, n) => sessionReducer(test, state, { type: 'answer', number: n, value: 'TRUE' }),
      s
    )

  it('uses the band table matching the test kind in exam mode', () => {
    expect(buildResult(test, allTrue(exam()))).toEqual({ raw: 40, total: 40, band: 9 })
    const general = makeTest('general')
    const s = createSession(general, { mode: 'exam' })
    const answered = sessionReducer(general, s, { type: 'answer', number: 1, value: 'TRUE' })
    expect(buildResult(general, answered).band).toBe(1)
  })

  it('gives no band for a partial practice', () => {
    const s = sessionReducer(test, practice(['p1']), { type: 'answer', number: 1, value: 'TRUE' })
    expect(buildResult(test, s)).toEqual({ raw: 1, total: 13, band: null })
  })

  it('gives a band for a full practice', () => {
    expect(buildResult(test, allTrue(practice())).band).toBe(9)
  })
})
