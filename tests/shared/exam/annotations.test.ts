import { describe, expect, it } from 'vitest'
import {
  addHighlight,
  clearRange,
  diffAnnotations,
  segmentText,
  type Annotation
} from '../../../src/shared/exam/annotations'

function highlight(id: string, start: number, end: number, blockId = 'b1'): Annotation {
  return { id, blockId, start, end, kind: 'highlight' }
}

const ranges = (list: Annotation[]): number[][] => list.map((a) => [a.start, a.end])

describe('addHighlight', () => {
  it('merges overlapping highlights', () => {
    const list = addHighlight([highlight('a', 2, 8)], highlight('b', 5, 12))
    expect(ranges(list)).toEqual([[2, 12]])
  })

  it('merges adjacent highlights', () => {
    const list = addHighlight([highlight('a', 2, 5)], highlight('b', 5, 9))
    expect(ranges(list)).toEqual([[2, 9]])
  })

  it('leaves other blocks and distant highlights alone', () => {
    const list = addHighlight(
      [highlight('a', 0, 3), highlight('c', 2, 8, 'b2')],
      highlight('b', 5, 9)
    )
    expect(list).toHaveLength(3)
  })

  it('never merges notes', () => {
    const note: Annotation = { id: 'n', blockId: 'b1', start: 2, end: 8, kind: 'note', note: 'x' }
    const list = addHighlight([note], highlight('b', 5, 9))
    expect(list).toHaveLength(2)
    expect(list[0]).toEqual(note)
  })
})

describe('clearRange', () => {
  it('splits a highlight when the middle is cleared', () => {
    const list = clearRange([highlight('a', 0, 10)], 'b1', 3, 6)
    expect(ranges(list)).toEqual([
      [0, 3],
      [6, 10]
    ])
    expect(new Set(list.map((a) => a.id)).size).toBe(2)
  })

  it('removes fully covered highlights and keeps notes', () => {
    const note: Annotation = { id: 'n', blockId: 'b1', start: 1, end: 4, kind: 'note', note: 'x' }
    expect(clearRange([highlight('a', 2, 4), note], 'b1', 0, 5)).toEqual([note])
  })
})

describe('segmentText', () => {
  it('splits text around an annotation', () => {
    const segments = segmentText('abcdef', [highlight('a', 1, 3)])
    expect(segments.map((s) => s.text)).toEqual(['a', 'bc', 'def'])
    expect(segments.map((s) => s.annotationIds)).toEqual([[], ['a'], []])
    expect(segments.map((s) => s.start)).toEqual([0, 1, 3])
  })

  it('returns one segment when nothing is annotated', () => {
    expect(segmentText('abc', [])).toEqual([{ text: 'abc', start: 0, annotationIds: [] }])
  })
})

describe('diffAnnotations', () => {
  it('reports added, removed and resized annotations', () => {
    const before = [highlight('a', 0, 3), highlight('b', 5, 8), highlight('c', 10, 12)]
    const after = [highlight('a', 0, 3), highlight('b', 5, 9), highlight('d', 20, 25)]
    const { removedIds, added } = diffAnnotations(before, after)
    expect(removedIds.sort()).toEqual(['b', 'c'])
    expect(added.map((a) => a.id).sort()).toEqual(['b', 'd'])
  })
})
