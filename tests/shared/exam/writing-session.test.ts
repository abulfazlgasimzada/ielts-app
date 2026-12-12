import { describe, expect, it } from 'vitest'
import { attemptSchema, buildResult } from '../../../src/shared/attempts'
import type { Test } from '../../../src/shared/content/schema'
import {
  createSession,
  sessionReducer,
  type SessionAction,
  type SessionState
} from '../../../src/shared/exam/session'
import {
  countEssayWords,
  taskBand,
  writingBand,
  writingGradeSchema,
  type WritingGrade
} from '../../../src/shared/writing'

const test: Test = {
  formatVersion: 1,
  id: 't',
  title: 'T',
  kind: 'academic',
  writing: {
    tasks: [
      {
        id: 'w1',
        number: 1,
        title: 'Task 1',
        minWords: 150,
        prompt: [{ id: 'a', type: 'image', src: 'images/c.png', alt: 'chart' }]
      },
      {
        id: 'w2',
        number: 2,
        title: 'Task 2',
        minWords: 250,
        prompt: [{ id: 'b', type: 'paragraph', text: 'Discuss.' }]
      }
    ]
  }
} as Test

function run(s: SessionState, ...actions: SessionAction[]): SessionState {
  return actions.reduce((state, a) => sessionReducer(test, state, a), s)
}

function grade(...bands: [number, number, number, number]): WritingGrade {
  const c = (band: number): { band: number; comment: string } => ({ band, comment: 'ok' })
  return {
    model: 'm',
    gradedAt: '2026-12-12T00:00:00.000Z',
    wordCount: 260,
    taskResponse: c(bands[0]),
    coherence: c(bands[1]),
    lexical: c(bands[2]),
    grammar: c(bands[3]),
    strengths: [],
    improvements: []
  }
}

const flat = (band: number): WritingGrade => grade(band, band, band, band)

describe('writing session', () => {
  it('uses a 60 minute exam limit and no audio', () => {
    const s = createSession(test, { section: 'writing', mode: 'exam' })
    expect(s.timeLimitMs).toBe(3_600_000)
    expect(s.audio).toBeNull()
  })

  it('gives practice Task 2 only 40 minutes with the timer on', () => {
    const s = createSession(test, {
      section: 'writing',
      mode: 'practice',
      partIds: ['w2'],
      timerEnabled: true
    })
    expect(s.timeLimitMs).toBe(2_400_000)
  })

  it('stores the essay under the task number', () => {
    const s = createSession(test, { section: 'writing', mode: 'exam' })
    const next = run(s, { type: 'start' }, { type: 'answer', number: 2, value: 'My essay' })
    expect(next.responses).toEqual({ 2: 'My essay' })
  })

  it('truncates a 12000 character essay to 10000', () => {
    const s = createSession(test, { section: 'writing', mode: 'exam' })
    const next = run(s, { type: 'start' }, { type: 'answer', number: 2, value: 'a'.repeat(12_000) })
    expect(next.responses[2]).toHaveLength(10_000)
  })

  it('keeps both essays through restore', () => {
    const s = createSession(test, { section: 'writing', mode: 'exam' })
    const next = run(
      s,
      { type: 'start' },
      { type: 'answer', number: 1, value: 'one' },
      { type: 'answer', number: 2, value: 'two' },
      { type: 'restore' }
    )
    expect(next.status).toBe('paused')
    expect(next.responses).toEqual({ 1: 'one', 2: 'two' })
  })

  it('ignores checkPart', () => {
    const s = createSession(test, { section: 'writing', mode: 'practice' })
    const started = run(s, { type: 'start' })
    expect(run(started, { type: 'checkPart', partId: 'w1' }).checkedPartIds).toEqual([])
  })

  it('builds an empty result for writing', () => {
    const s = run(createSession(test, { section: 'writing', mode: 'exam' }), { type: 'submit' })
    expect(buildResult(test, s)).toEqual({ raw: 0, total: 0, band: null })
  })
})

describe('writing grades', () => {
  it('counts essay words', () => {
    expect(countEssayWords("It's 2026 — a new year.  ")).toBe(5)
  })

  it('rounds the task band to half a band', () => {
    expect(taskBand(grade(6, 6.5, 7, 6.5))).toBe(6.5)
  })

  it('weights task 2 double', () => {
    expect(writingBand(flat(6), flat(7))).toBe(6.5)
    expect(writingBand(flat(6.5), flat(6.5))).toBe(6.5)
  })

  it('needs both tasks for a writing band', () => {
    expect(writingBand(flat(6), undefined)).toBeNull()
  })

  it('rejects bands off the half step or above 9', () => {
    expect(writingGradeSchema.safeParse(flat(6.3)).success).toBe(false)
    expect(writingGradeSchema.safeParse(flat(9.5)).success).toBe(false)
    expect(writingGradeSchema.safeParse(flat(6.5)).success).toBe(true)
  })
})

describe('attempt schema', () => {
  it('still parses an old reading attempt without grades', () => {
    const session = createSession(test, { section: 'writing', mode: 'exam' })
    const old = {
      id: 'a',
      testId: 't',
      testTitle: 'T',
      section: 'reading',
      mode: 'exam',
      createdAt: 'x',
      updatedAt: 'x',
      session: { ...session, section: 'reading' },
      result: null
    }
    expect(attemptSchema.safeParse(old).success).toBe(true)
  })

  it('rejects an essay over the cap', () => {
    const session = createSession(test, { section: 'writing', mode: 'exam' })
    const bad = {
      id: 'a',
      testId: 't',
      testTitle: 'T',
      section: 'writing',
      mode: 'exam',
      createdAt: 'x',
      updatedAt: 'x',
      session: { ...session, responses: { 2: 'a'.repeat(10_001) } },
      result: null
    }
    expect(attemptSchema.safeParse(bad).success).toBe(false)
  })
})
