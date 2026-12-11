import { describe, expect, it } from 'vitest'
import {
  isReadingExamEligible,
  validateManifest,
  validateTest,
  isSafeRelativePath
} from '../../../src/shared/content/validate'

type Json = Record<string, unknown>

function tfngGroup(id: string, numbers: number[]): Json {
  return {
    id,
    type: 'tfng',
    instructions: 'Choose TRUE, FALSE or NOT GIVEN.',
    questions: numbers.map((number) => ({
      number,
      statement: `Statement ${number}`,
      answer: 'TRUE'
    }))
  }
}

function makeTest(groups: Json[] = [tfngGroup('g1', [1, 2])], blocks: Json[] = []): Json {
  return {
    formatVersion: 1,
    id: 'sample-test',
    title: 'Sample',
    kind: 'academic',
    reading: {
      passages: [
        {
          id: 'p1',
          title: 'Passage',
          blocks: [{ id: 'b1', type: 'paragraph', text: 'Some text.' }, ...blocks],
          groups
        }
      ]
    }
  }
}

function errorsOf(json: unknown): string[] {
  const result = validateTest(json)
  if (result.ok) throw new Error('expected validation to fail')
  return result.errors
}

function numberedTest(passageSizes: number[][]): Json {
  const test = makeTest()
  ;(test.reading as Json).passages = passageSizes.map((numbers, i) => ({
    id: `p${i}`,
    title: 'P',
    blocks: [],
    groups: [tfngGroup(`g${i}`, numbers)]
  }))
  return test
}

const range = (from: number, to: number): number[] =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i)

describe('validateTest', () => {
  it('accepts a minimal test', () => {
    expect(validateTest(makeTest()).ok).toBe(true)
  })

  it('asks for a newer app when formatVersion is too high', () => {
    const errors = errorsOf({ ...makeTest(), formatVersion: 2 })
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('formatVersion')
    expect(errors[0]).toContain('This test needs a newer app version')
  })

  it('rejects unknown keys', () => {
    expect(errorsOf({ ...makeTest(), extra: 1 }).length).toBeGreaterThan(0)
  })

  it('rejects duplicate question numbers across groups', () => {
    const errors = errorsOf(makeTest([tfngGroup('g1', [4, 5]), tfngGroup('g2', [5, 6])]))
    expect(errors.some((e) => e.includes('question 5') && e.includes('duplicate'))).toBe(true)
  })

  it('checks gap-fill placeholders against answers', () => {
    const gapFill = (answers: Record<string, string[]>): Json => ({
      id: 'g1',
      type: 'gap-fill',
      instructions: 'Fill the gaps.',
      wordLimit: { maxWords: 2, allowNumber: true },
      layout: 'text',
      lines: ['The {{7}} is big.'],
      answers
    })
    expect(validateTest(makeTest([gapFill({ '7': ['cat'] })])).ok).toBe(true)
    expect(errorsOf(makeTest([gapFill({})])).join('\n')).toContain('7')
    expect(errorsOf(makeTest([gapFill({ '7': ['cat'], '8': ['dog'] })])).join('\n')).toContain('8')
  })

  it('rejects an mcq-single answer outside the options', () => {
    const group = {
      id: 'g1',
      type: 'mcq-single',
      instructions: 'Choose.',
      questions: [
        {
          number: 1,
          prompt: 'Q',
          options: [
            { key: 'A', text: 'a' },
            { key: 'B', text: 'b' }
          ],
          answer: 'E'
        }
      ]
    }
    const errors = errorsOf(makeTest([group]))
    expect(
      errors.some((e) => e.startsWith('reading.passages[0].groups[0].questions[0].answer'))
    ).toBe(true)
  })

  it('rejects an mcq-multi answer count that differs from numbers', () => {
    const group = {
      id: 'g1',
      type: 'mcq-multi',
      instructions: 'Choose two.',
      numbers: [1, 2],
      prompt: 'Q',
      options: [
        { key: 'A', text: 'a' },
        { key: 'B', text: 'b' },
        { key: 'C', text: 'c' }
      ],
      answer: ['A']
    }
    expect(errorsOf(makeTest([group]))).toContain(
      'reading.passages[0].groups[0].answer: expected 2 answers, got 1'
    )
  })

  it.each(['../x.png', '/etc/x'])('rejects unsafe image path %s', (src) => {
    const errors = errorsOf(makeTest(undefined, [{ id: 'b2', type: 'image', src, alt: 'x' }]))
    expect(errors.some((e) => e.includes('unsafe path'))).toBe(true)
  })

  it('puts the JSON path in schema errors', () => {
    const group = tfngGroup('g1', [1, 2])
    ;(group.questions as Json[])[1].answer = 'MAYBE'
    const errors = errorsOf(makeTest([tfngGroup('g0', [3]), group]))
    expect(
      errors.some((e) => e.startsWith('reading.passages[0].groups[1].questions[1].answer:'))
    ).toBe(true)
  })
})

describe('group cross-checks', () => {
  const opts = (keys: string[]): Json[] => keys.map((key) => ({ key, text: key }))
  const base = { id: 'g1', instructions: 'x' }
  const text = (group: Json): string => errorsOf(makeTest([group])).join('\n')

  it('reads gap-fill placeholders from table cells', () => {
    const group = {
      ...base,
      type: 'gap-fill',
      wordLimit: { maxWords: 1, allowNumber: false },
      layout: 'table',
      table: [['Name', '{{3}}']],
      answers: { '3': ['x'], '4': ['y'] }
    }
    expect(text(group)).toContain('answers.4')
  })

  it('rejects word-bank answers outside the options', () => {
    const group = {
      ...base,
      type: 'word-bank',
      options: opts(['A', 'B']),
      lines: ['{{1}}'],
      answers: { '1': 'Z' }
    }
    expect(text(group)).toContain('answers.1')
  })

  it('rejects bad gap keys and explanations without answers', () => {
    const group = {
      ...base,
      type: 'word-bank',
      options: opts(['A', 'B']),
      lines: ['{{1}}'],
      answers: { '1': 'A' },
      explanations: { '2': 'e' }
    }
    expect(text(group)).toContain('explanations.2')
    expect(text({ ...group, answers: { one: 'A' } })).toContain('answers.one')
  })

  it('rejects a matching answer outside the options', () => {
    const group = {
      ...base,
      type: 'matching',
      options: opts(['A', 'B']),
      allowReuse: true,
      questions: [{ number: 1, prompt: 'p', answer: 'Q' }]
    }
    expect(text(group)).toContain('questions[0].answer')
  })

  it('rejects repeated matching answers unless reuse is allowed', () => {
    const group = {
      ...base,
      type: 'matching',
      options: opts(['A', 'B']),
      allowReuse: false,
      questions: [
        { number: 1, prompt: 'p', answer: 'A' },
        { number: 2, prompt: 'p', answer: 'A' }
      ]
    }
    expect(text(group)).toContain('used more than once')
    expect(validateTest(makeTest([{ ...group, allowReuse: true }])).ok).toBe(true)
  })

  it('rejects duplicate option keys and duplicate mcq-multi answers', () => {
    const multi = {
      ...base,
      type: 'mcq-multi',
      numbers: [1, 2],
      prompt: 'p',
      options: opts(['A', 'A', 'B']),
      answer: ['A', 'A']
    }
    const found = text(multi)
    expect(found).toContain('duplicate key "A"')
    expect(found).toContain('duplicate answer "A"')
  })
})

describe('isReadingExamEligible', () => {
  const eligible = (sizes: number[][]): boolean => {
    const result = validateTest(numberedTest(sizes))
    if (!result.ok) throw new Error(result.errors.join('\n'))
    return isReadingExamEligible(result.test)
  }

  it('is true for numbers 1 to 40', () => {
    expect(eligible([range(1, 13), range(14, 27), range(28, 40)])).toBe(true)
  })

  it('is false for 39 questions', () => {
    expect(eligible([range(1, 13), range(14, 26), range(27, 39)])).toBe(false)
  })

  it('is false when numbers skip one', () => {
    expect(eligible([range(1, 13), range(15, 27), range(28, 41)])).toBe(false)
  })
})

describe('validateManifest', () => {
  const entry = {
    id: 'sample-test',
    title: 'Sample',
    kind: 'academic',
    sections: ['reading'],
    version: 1,
    files: [{ path: 'tests/sample-test/test.json', sha256: 'a'.repeat(64), size: 10 }]
  }

  it('accepts a manifest', () => {
    expect(validateManifest({ formatVersion: 1, tests: [entry] }).ok).toBe(true)
  })

  it('rejects unsafe file paths', () => {
    const bad = { ...entry, files: [{ ...entry.files[0], path: '../evil' }] }
    expect(validateManifest({ formatVersion: 1, tests: [bad] }).ok).toBe(false)
  })
})

describe('isSafeRelativePath', () => {
  it.each(['a/b.png', 'images/x.png'])('allows %s', (p) => {
    expect(isSafeRelativePath(p)).toBe(true)
  })
  it.each(['', '/a', '\\a', 'C:/a', 'a/../b', 'a\\b', '..'])('rejects %j', (p) => {
    expect(isSafeRelativePath(p)).toBe(false)
  })
})
