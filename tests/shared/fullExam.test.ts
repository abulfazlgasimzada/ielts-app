import { describe, expect, it } from 'vitest'
import {
  fullExamAttempts,
  fullExamStage,
  overallBand,
  pendingFullExams
} from '../../src/shared/fullExam'
import { summary } from './helpers'

const done = { raw: 30, total: 40, band: 7 }

const listening = summary({ id: 'l', section: 'listening', fullExamId: 'fx1' })
const reading = summary({ id: 'r', section: 'reading', fullExamId: 'fx1' })
const writing = summary({ id: 'w', section: 'writing', fullExamId: 'fx1' })

describe('fullExamAttempts', () => {
  it('picks the attempts of one full exam by section', () => {
    const other = summary({ id: 'x', section: 'reading', fullExamId: 'fx2' })
    const got = fullExamAttempts([listening, other, reading], 'fx1')
    expect(got.listening?.id).toBe('l')
    expect(got.reading?.id).toBe('r')
    expect(got.writing).toBeUndefined()
  })

  it('prefers a submitted attempt, then the newest one', () => {
    const old = summary({ id: 'o', section: 'reading', fullExamId: 'fx1', createdAt: '2026-01-01' })
    const fresh = summary({
      id: 'n',
      section: 'reading',
      fullExamId: 'fx1',
      createdAt: '2026-01-02'
    })
    const submitted = summary({
      id: 's',
      section: 'reading',
      fullExamId: 'fx1',
      createdAt: '2026-01-01',
      result: done
    })
    const unfinished = (a: object): object => ({ ...a, result: null })
    const list = [unfinished(old), unfinished(fresh)] as never[]
    expect(fullExamAttempts(list, 'fx1').reading?.id).toBe('n')
    expect(fullExamAttempts([...list, submitted], 'fx1').reading?.id).toBe('s')
    expect(fullExamAttempts([submitted, ...list], 'fx1').reading?.id).toBe('s')
  })
})

describe('fullExamStage', () => {
  it('starts with listening when nothing exists', () => {
    expect(fullExamStage({})).toEqual({ stage: 'listening', inProgress: null })
  })

  it('moves to reading after a submitted listening', () => {
    expect(fullExamStage({ listening })).toEqual({ stage: 'reading', inProgress: null })
  })

  it('keeps the unfinished reading attempt as inProgress', () => {
    const open = { ...reading, result: null }
    expect(fullExamStage({ listening, reading: open })).toEqual({
      stage: 'reading',
      inProgress: open
    })
  })

  it('is done after writing', () => {
    const w = { ...writing, result: { raw: 0, total: 0, band: null } }
    expect(fullExamStage({ listening, reading, writing: w }).stage).toBe('done')
  })
})

describe('pendingFullExams', () => {
  it('lists ids that are not done, newest first', () => {
    const w = { ...writing, result: { raw: 0, total: 0, band: null } }
    const newer = summary({
      id: 'n',
      section: 'listening',
      fullExamId: 'fx3',
      createdAt: '2026-12-09T10:00:00.000Z',
      result: done
    })
    const list = [listening, reading, w, newer, summary({ id: 'plain' })]
    expect(pendingFullExams(list)).toEqual(['fx3'])
    const older = [listening, newer]
    expect(pendingFullExams(older)).toEqual(['fx3', 'fx1'])
  })
})

describe('overallBand', () => {
  it('averages and rounds to half bands', () => {
    expect(overallBand(7, 6.5, 6)).toBe(6.5)
    expect(overallBand(7, 7.5, 7)).toBe(7)
  })

  it('is null when a band is missing', () => {
    expect(overallBand(7, 7, null)).toBeNull()
    expect(overallBand(null, 7, 7)).toBeNull()
  })
})
