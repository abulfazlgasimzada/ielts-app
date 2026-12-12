import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  isListeningExamEligible,
  isReadingExamEligible,
  isWritingExamEligible,
  partNumbers,
  validateTest
} from '../../src/shared/content/validate'

const testPath = resolve(__dirname, '../../sample-content/tests/sample-academic-1/test.json')
const result = validateTest(JSON.parse(readFileSync(testPath, 'utf8')))

describe('sample academic test', () => {
  it('passes validation', () => {
    expect(result.ok).toBe(true)
  })

  it('is a full reading exam numbered 1 to 40', () => {
    if (!result.ok) throw new Error(result.errors.join('\n'))
    const { passages } = result.test.reading!
    const numbers = passages.flatMap(partNumbers).sort((a, b) => a - b)
    expect(isReadingExamEligible(result.test)).toBe(true)
    expect(numbers).toEqual(Array.from({ length: 40 }, (_, i) => i + 1))
    expect(passages.map((p) => partNumbers(p).length)).toEqual([13, 13, 14])
  })

  it('uses every question type', () => {
    if (!result.ok) throw new Error(result.errors.join('\n'))
    const types = new Set(result.test.reading!.passages.flatMap((p) => p.groups.map((g) => g.type)))
    expect([...types].sort()).toEqual([
      'diagram-label',
      'gap-fill',
      'matching',
      'mcq-multi',
      'mcq-single',
      'short-answer',
      'tfng',
      'word-bank',
      'ynng'
    ])
  })

  it('is a full listening exam with every audio file present', () => {
    if (!result.ok) throw new Error(result.errors.join('\n'))
    const { parts } = result.test.listening!
    expect(isListeningExamEligible(result.test)).toBe(true)
    expect(parts.map((p) => partNumbers(p).length)).toEqual([10, 10, 10, 10])
    for (const part of parts) {
      expect(existsSync(resolve(dirname(testPath), part.audio.src))).toBe(true)
    }
  })

  it('has every diagram image next to the test', () => {
    if (!result.ok) throw new Error(result.errors.join('\n'))
    const sources = result.test.reading!.passages.flatMap((p) =>
      p.groups.flatMap((g) => (g.type === 'diagram-label' ? [g.image.src] : []))
    )
    expect(sources.length).toBeGreaterThan(0)
    for (const src of sources) expect(existsSync(resolve(dirname(testPath), src))).toBe(true)
  })

  it('is a full writing exam with the chart image present', () => {
    if (!result.ok) throw new Error(result.errors.join('\n'))
    expect(isWritingExamEligible(result.test)).toBe(true)
    const images = result.test.writing!.tasks.flatMap((t) =>
      t.prompt.flatMap((b) => (b.type === 'image' ? [b.src] : []))
    )
    expect(images).toEqual(['images/writing-task1.png'])
    expect(existsSync(resolve(dirname(testPath), images[0]))).toBe(true)
  })
})
