import { describe, expect, it } from 'vitest'
import { isListeningExamEligible, validateTest } from '../../../src/shared/content/validate'

type Json = Record<string, unknown>

function tfng(id: string, numbers: number[]): Json {
  return {
    id,
    type: 'tfng',
    instructions: 'Choose.',
    questions: numbers.map((number) => ({ number, statement: `S${number}`, answer: 'TRUE' }))
  }
}

function part(index: number, src = `audio/p${index}.m4a`, durationSec = 300): Json {
  const first = index * 10 + 1
  const numbers = Array.from({ length: 10 }, (_, i) => first + i)
  return {
    id: `l${index}`,
    title: `Part ${index + 1}`,
    audio: { src, durationSec },
    groups: [tfng(`g${index}`, numbers)]
  }
}

function makeTest(parts: Json[], reading?: Json): Json {
  return {
    formatVersion: 1,
    id: 'sample-test',
    title: 'Sample',
    kind: 'academic',
    listening: { parts },
    ...(reading ? { reading } : {})
  }
}

const fourParts = (): Json[] => [0, 1, 2, 3].map((i) => part(i))

function errorsOf(json: unknown): string[] {
  const result = validateTest(json)
  if (result.ok) throw new Error('expected validation to fail')
  return result.errors
}

describe('listening content', () => {
  it('accepts a valid 4-part test as an exam', () => {
    const result = validateTest(makeTest(fourParts()))
    expect(result.ok).toBe(true)
    if (result.ok) expect(isListeningExamEligible(result.test)).toBe(true)
  })

  it('is not an exam with 3 parts', () => {
    const result = validateTest(makeTest(fourParts().slice(0, 3)))
    expect(result.ok).toBe(true)
    if (result.ok) expect(isListeningExamEligible(result.test)).toBe(false)
  })

  it('rejects unsafe audio paths', () => {
    const parts = [part(0, '../x.m4a')]
    expect(errorsOf(makeTest(parts)).join()).toContain('unsafe path')
  })

  it('rejects other audio formats', () => {
    expect(errorsOf(makeTest([part(0, 'audio/a.wav')])).join()).toContain('.m4a or .mp3')
  })

  it('accepts .MP3 in any case', () => {
    expect(validateTest(makeTest([part(0, 'audio/a.MP3')])).ok).toBe(true)
  })

  it('rejects a zero duration', () => {
    expect(errorsOf(makeTest([part(0, 'audio/a.m4a', 0)])).length).toBeGreaterThan(0)
  })

  it('reports duplicate numbers inside listening', () => {
    const parts = [part(0), part(0)]
    expect(errorsOf(makeTest(parts)).join()).toContain('listening.parts[1].groups[0]')
  })

  it('numbers reading and listening independently', () => {
    const reading = {
      passages: [{ id: 'p1', title: 'P', blocks: [], groups: [tfng('r1', [1, 2])] }]
    }
    expect(validateTest(makeTest([part(0)], reading)).ok).toBe(true)
  })
})
