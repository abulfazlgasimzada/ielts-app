import { describe, expect, it } from 'vitest'
import { buildResult } from '../../../src/shared/attempts'
import type { Test } from '../../../src/shared/content/schema'
import {
  createSession,
  inReview,
  sessionReducer,
  type SessionAction,
  type SessionState
} from '../../../src/shared/exam/session'

const durations = [300, 310, 320, 330]

function makeListeningTest(): Test {
  let next = 1
  const parts = durations.map((durationSec, i) => ({
    id: `l${i + 1}`,
    title: `Part ${i + 1}`,
    audio: { src: `audio/l${i + 1}.mp3`, durationSec },
    groups: [
      {
        id: `g${i + 1}`,
        type: 'tfng' as const,
        instructions: 'Choose.',
        questions: Array.from({ length: 10 }, () => ({
          number: next++,
          statement: 's',
          answer: 'TRUE' as const
        }))
      }
    ]
  }))
  return { formatVersion: 1, id: 't', title: 'T', kind: 'academic', listening: { parts } }
}

const test = makeListeningTest()

function run(s: SessionState, ...actions: SessionAction[]): SessionState {
  return actions.reduce((state, a) => sessionReducer(test, state, a), s)
}

const exam = (): SessionState => createSession(test, { section: 'listening', mode: 'exam' })

describe('listening session', () => {
  it('sets the exam limit to audio plus review time', () => {
    expect(exam().timeLimitMs).toBe(1_260_000 + 120_000)
  })

  it('finishes after the last part ends', () => {
    const end: SessionAction = { type: 'audioEnded' }
    const s = run(exam(), { type: 'start' }, end, end, end, end)
    expect(s.audio).toEqual({ partIndex: 3, positionMs: 0, finished: true })
    expect(inReview(s)).toBe(true)
  })

  it('moves the current part with the audio in an exam', () => {
    const s = run(exam(), { type: 'start' }, { type: 'audioEnded' })
    expect(s.audio?.partIndex).toBe(1)
    expect(s.currentPartIndex).toBe(1)
  })

  it('keeps the current part when the student is viewing another one', () => {
    const s = run(exam(), { type: 'start' }, { type: 'goToPart', index: 2 }, { type: 'audioEnded' })
    expect(s.audio?.partIndex).toBe(1)
    expect(s.currentPartIndex).toBe(2)
  })

  it('ignores audio progress reported for another part', () => {
    const s = run(exam(), { type: 'start' }, { type: 'audioEnded' })
    expect(run(s, { type: 'audioProgress', partIndex: 0, positionMs: 5000 })).toBe(s)
    expect(
      run(s, { type: 'audioProgress', partIndex: 1, positionMs: 5000 }).audio?.positionMs
    ).toBe(5000)
  })

  it('ignores audio progress while paused and bad values', () => {
    const paused = run(exam(), { type: 'start' }, { type: 'restore' })
    expect(
      run(paused, { type: 'audioProgress', partIndex: 0, positionMs: 500 }).audio?.positionMs
    ).toBe(0)
    const running = run(exam(), { type: 'start' })
    expect(run(running, { type: 'audioProgress', partIndex: 0, positionMs: -1 })).toBe(running)
    expect(run(running, { type: 'audioProgress', partIndex: 0, positionMs: NaN })).toBe(running)
  })

  it('keeps the audio position on restore', () => {
    const s = run(
      exam(),
      { type: 'start' },
      { type: 'audioProgress', partIndex: 0, positionMs: 4000 },
      { type: 'restore' }
    )
    expect(s.status).toBe('paused')
    expect(s.audio?.positionMs).toBe(4000)
  })

  it('does not advance the part in practice', () => {
    const s = run(
      createSession(test, { section: 'listening', mode: 'practice' }),
      { type: 'start' },
      { type: 'audioEnded' }
    )
    expect(s.audio).toEqual({ partIndex: 0, positionMs: 300_000, finished: false })
    expect(s.currentPartIndex).toBe(0)
  })

  it('uses the listening practice timer per part', () => {
    const s = createSession(test, {
      section: 'listening',
      mode: 'practice',
      partIds: ['l1', 'l2'],
      timerEnabled: true
    })
    expect(s.timeLimitMs).toBe(1_200_000)
  })

  it('scores with the listening band table', () => {
    const answers = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, 'TRUE']))
    const result = buildResult(test, { ...exam(), responses: answers })
    expect(result).toEqual({ raw: 40, total: 40, band: 9 })
  })

  it('has no audio state for reading', () => {
    const reading: Test = {
      formatVersion: 1,
      id: 'r',
      title: 'R',
      kind: 'academic',
      reading: { passages: [{ id: 'p1', title: 'P', blocks: [], groups: [] }] }
    }
    expect(createSession(reading, { section: 'reading', mode: 'exam' }).audio).toBeNull()
  })

  it('clamps audio progress to the part duration', () => {
    const s = run(
      exam(),
      { type: 'start' },
      { type: 'audioProgress', partIndex: 0, positionMs: 999_999 }
    )
    expect(s.audio?.positionMs).toBe(300_000)
    expect(run(s, { type: 'audioProgress', partIndex: 0, positionMs: Infinity })).toBe(s)
  })

  it('restarts the audio when practice switches part', () => {
    const s = run(
      createSession(test, { section: 'listening', mode: 'practice' }),
      { type: 'start' },
      { type: 'audioProgress', partIndex: 0, positionMs: 7000 },
      { type: 'goToPart', index: 2 }
    )
    expect(s.audio).toEqual({ partIndex: 2, positionMs: 0, finished: false })
    const back = run(s, { type: 'goToQuestion', number: 3 })
    expect(back.audio?.partIndex).toBe(0)
  })

  it('keeps the audio running when an exam student switches part', () => {
    const s = run(
      exam(),
      { type: 'start' },
      { type: 'audioProgress', partIndex: 0, positionMs: 7000 }
    )
    const moved = run(s, { type: 'goToPart', index: 2 })
    expect(moved.currentPartIndex).toBe(2)
    expect(moved.audio).toEqual({ partIndex: 0, positionMs: 7000, finished: false })
  })

  it('gives no band for a partial listening practice', () => {
    const practice = createSession(test, {
      section: 'listening',
      mode: 'practice',
      partIds: ['l1']
    })
    expect(buildResult(test, { ...practice, responses: { 1: 'TRUE' } }).band).toBeNull()
  })
})
