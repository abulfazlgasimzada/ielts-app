import { describe, expect, it } from 'vitest'
import {
  countWords,
  expandAlternatives,
  normalizeAnswer
} from '../../../src/shared/scoring/normalize'

describe('normalizeAnswer', () => {
  it('lowercases, trims, collapses spaces and drops trailing dots', () => {
    expect(normalizeAnswer('  The  River. ')).toBe('the river')
  })

  it('maps curly quotes to straight ones', () => {
    expect(normalizeAnswer('it’s “fine”')).toBe('it\'s "fine"')
  })

  it('joins a number and its percent sign', () => {
    expect(normalizeAnswer('15 %')).toBe('15%')
  })

  it('keeps hyphens', () => {
    expect(normalizeAnswer('Well-known')).toBe('well-known')
  })
})

describe('expandAlternatives', () => {
  it('returns the text with and without an optional group', () => {
    expect(expandAlternatives('(the) river bank')).toEqual(['the river bank', 'river bank'])
  })

  it('returns all combinations for several groups', () => {
    expect(expandAlternatives('(a) cat (b)').sort()).toEqual(['a cat', 'a cat b', 'cat', 'cat b'])
  })

  it('returns plain text unchanged', () => {
    expect(expandAlternatives('river')).toEqual(['river'])
  })
})

describe('countWords', () => {
  it('counts words and numbers separately', () => {
    expect(countWords('3 big dogs')).toEqual({ words: 2, numbers: 1 })
    expect(countWords('12,000 and 3.5% of 10:30')).toEqual({ words: 2, numbers: 3 })
  })
})
