import { describe, expect, it } from 'vitest'
import { sectionParts } from '../../../src/shared/content/parts'
import { isWritingExamEligible, validateTest } from '../../../src/shared/content/validate'

type Json = Record<string, unknown>

function task1(src = 'images/chart.png', minWords = 150): Json {
  return {
    id: 'w1',
    number: 1,
    title: 'Task 1',
    minWords,
    prompt: [
      { id: 'p1', type: 'paragraph', text: 'Summarise the chart.' },
      { id: 'p2', type: 'image', src, alt: 'A chart' }
    ]
  }
}

function task2(number = 2, minWords = 250): Json {
  return {
    id: `w${number}`,
    number,
    title: `Task ${number}`,
    minWords,
    prompt: [{ id: 'p1', type: 'paragraph', text: 'Discuss both views.' }]
  }
}

function makeTest(tasks: Json[], kind = 'academic'): Json {
  return { formatVersion: 1, id: 'sample-test', title: 'Sample', kind, writing: { tasks } }
}

function errorsOf(json: unknown): string[] {
  const result = validateTest(json)
  return result.ok ? [] : result.errors
}

describe('writing content', () => {
  it('accepts a valid two-task writing section', () => {
    const result = validateTest(makeTest([task1(), task2()]))
    expect(result.ok).toBe(true)
  })

  it('rejects a duplicate task number', () => {
    const errors = errorsOf(makeTest([task2(2), task2(2)]))
    expect(errors.some((e) => e.includes('duplicate task number 2'))).toBe(true)
  })

  it('rejects an academic Task 1 without an image', () => {
    const noImage = { ...task1(), prompt: [{ id: 'p1', type: 'paragraph', text: 'Describe.' }] }
    const errors = errorsOf(makeTest([noImage, task2()]))
    expect(errors.some((e) => e.includes('needs one image'))).toBe(true)
  })

  it('rejects an SVG image in Task 1', () => {
    const errors = errorsOf(makeTest([task1('images/chart.svg'), task2()]))
    expect(errors.some((e) => e.includes('.png or .jpg'))).toBe(true)
  })

  it('rejects the wrong minWords', () => {
    expect(errorsOf(makeTest([task1('images/chart.png', 200), task2()])).length).toBeGreaterThan(0)
    expect(errorsOf(makeTest([task1(), task2(2, 300)])).length).toBeGreaterThan(0)
  })

  it('is exam eligible only with tasks 1 and 2', () => {
    const both = validateTest(makeTest([task1(), task2()]))
    const only2 = validateTest(makeTest([task2()]))
    if (!both.ok || !only2.ok) throw new Error('expected valid tests')
    expect(isWritingExamEligible(both.test)).toBe(true)
    expect(isWritingExamEligible(only2.test)).toBe(false)
  })

  it('lists tasks as parts without question groups', () => {
    const result = validateTest(makeTest([task1(), task2()]))
    if (!result.ok) throw new Error('expected a valid test')
    const parts = sectionParts(result.test, 'writing')
    expect(parts).toHaveLength(2)
    expect(parts.every((p) => p.groups.length === 0)).toBe(true)
  })
})
