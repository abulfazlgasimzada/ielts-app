import { describe, expect, it } from 'vitest'
import { parseRange } from '../../src/main/content/range'

describe('parseRange', () => {
  it('returns null without a header', () => {
    expect(parseRange(null, 100)).toBeNull()
  })

  it('parses closed, open-ended and suffix ranges', () => {
    expect(parseRange('bytes=10-19', 100)).toEqual({ start: 10, end: 19 })
    expect(parseRange('bytes=90-', 100)).toEqual({ start: 90, end: 99 })
    expect(parseRange('bytes=-20', 100)).toEqual({ start: 80, end: 99 })
  })

  it('clamps the end and an oversized suffix', () => {
    expect(parseRange('bytes=50-500', 100)).toEqual({ start: 50, end: 99 })
    expect(parseRange('bytes=-500', 100)).toEqual({ start: 0, end: 99 })
  })

  it('rejects out of bounds, malformed and multi-range headers', () => {
    for (const header of [
      'bytes=100-',
      'bytes=200-300',
      'bytes=20-10',
      'bytes=-0',
      'bytes=-',
      'items=0-1',
      'bytes=abc',
      'bytes=0-1,5-6'
    ]) {
      expect(parseRange(header, 100)).toBe('invalid')
    }
  })
})
