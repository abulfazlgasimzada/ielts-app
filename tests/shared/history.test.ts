import { describe, expect, it } from 'vitest'
import { attemptSchema } from '../../src/shared/attempts'
import { attemptBand, bandSeries, sectionStats } from '../../src/shared/history'
import type { WritingGrade } from '../../src/shared/writing'
import { summary } from './helpers'

function grade(n: number): WritingGrade {
  const c = { band: n, comment: 'ok' }
  return {
    model: 'm',
    gradedAt: '2026-12-01T10:00:00.000Z',
    wordCount: 250,
    taskResponse: c,
    coherence: c,
    lexical: c,
    grammar: c,
    strengths: [],
    improvements: []
  }
}

describe('attemptBand', () => {
  it('uses the result band for reading and listening', () => {
    expect(attemptBand(summary())).toBe(7)
  })

  it('computes the writing band from both task grades', () => {
    const w = summary({
      section: 'writing',
      result: { raw: 0, total: 0, band: null },
      grades: { '1': grade(6), '2': grade(7) }
    })
    expect(attemptBand(w)).toBe(6.5)
  })

  it('is null for ungraded writing and unfinished attempts', () => {
    expect(
      attemptBand(summary({ section: 'writing', result: { raw: 0, total: 0, band: null } }))
    ).toBeNull()
    expect(attemptBand(summary({ result: null }))).toBeNull()
  })
})

describe('bandSeries', () => {
  it('skips practice attempts without a band and orders by date', () => {
    const list = [
      summary({
        id: 'late',
        createdAt: '2026-12-05T10:00:00.000Z',
        result: { raw: 32, total: 40, band: 7.5 }
      }),
      summary({
        id: 'practice',
        createdAt: '2026-12-03T10:00:00.000Z',
        mode: 'practice',
        result: { raw: 5, total: 10, band: null }
      }),
      summary({
        id: 'early',
        createdAt: '2026-12-02T10:00:00.000Z',
        result: { raw: 28, total: 40, band: 6.5 }
      }),
      summary({ id: 'open', result: null })
    ]
    const series = bandSeries(list)
    expect(series.reading.map((p) => p.attemptId)).toEqual(['early', 'late'])
    expect(series.reading.map((p) => p.band)).toEqual([6.5, 7.5])
    expect(series.listening).toEqual([])
    expect(series.writing).toEqual([])
  })

  it('puts a writing band of 6.5 from grades 6 and 7 in the series', () => {
    const w = summary({
      id: 'w',
      section: 'writing',
      result: { raw: 0, total: 0, band: null },
      grades: { '1': grade(6), '2': grade(7) }
    })
    expect(bandSeries([w]).writing).toEqual([{ date: w.createdAt, band: 6.5, attemptId: 'w' }])
  })
})

describe('sectionStats', () => {
  it('counts attempts and finds latest and best', () => {
    const list = [
      summary({
        id: 'a',
        createdAt: '2026-12-01T10:00:00.000Z',
        result: { raw: 1, total: 40, band: 8 }
      }),
      summary({
        id: 'b',
        createdAt: '2026-12-02T10:00:00.000Z',
        result: { raw: 1, total: 40, band: 6 }
      })
    ]
    const stats = sectionStats(list)
    expect(stats.reading).toEqual({ attempts: 2, latest: 6, best: 8 })
    expect(stats.listening).toEqual({ attempts: 0, latest: null, best: null })
  })
})

describe('attemptSchema fullExamId', () => {
  const base = {
    id: 'a1',
    testId: 't1',
    testTitle: 'Test 1',
    section: 'reading',
    mode: 'exam',
    createdAt: 'x',
    updatedAt: 'x',
    session: {
      section: 'reading',
      mode: 'exam',
      partIds: [],
      status: 'running',
      timeLimitMs: 3600000,
      remainingMs: 3600000,
      responses: {},
      flagged: [],
      checkedPartIds: [],
      currentPartIndex: 0,
      currentQuestion: null,
      annotations: [],
      audio: null
    },
    result: null
  }

  it('parses an attempt without fullExamId', () => {
    const r = attemptSchema.safeParse(base)
    if (!r.success) console.log(JSON.stringify(r.error.issues))
    expect(r.success).toBe(true)
  })

  it('accepts a valid id and rejects a bad one', () => {
    expect(attemptSchema.safeParse({ ...base, fullExamId: 'abc-123' }).success).toBe(true)
    expect(attemptSchema.safeParse({ ...base, fullExamId: 'bad id!' }).success).toBe(false)
  })
})
