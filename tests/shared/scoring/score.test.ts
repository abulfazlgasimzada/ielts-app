import { describe, expect, it } from 'vitest'
import type { Passage, QuestionGroup } from '../../../src/shared/content/schema'
import { expectedAnswer, isCorrect, scoreResponses } from '../../../src/shared/scoring/score'

const base = { id: 'g', instructions: '' }
const limit2 = { maxWords: 2, allowNumber: true }

function gapFill(answers: Record<string, string[]>, wordLimit = limit2): QuestionGroup {
  return { ...base, type: 'gap-fill', wordLimit, layout: 'text', lines: [], answers }
}

describe('typed answers', () => {
  const group = gapFill({ '1': ['(the) river bank'] }, { maxWords: 3, allowNumber: true })

  it('accepts case differences, optional words and trailing dots', () => {
    expect(isCorrect(group, 1, { 1: 'River Bank' })).toBe(true)
    expect(isCorrect(group, 1, { 1: 'the river bank.' })).toBe(true)
  })

  it('rejects partial and empty responses', () => {
    expect(isCorrect(group, 1, { 1: 'river' })).toBe(false)
    expect(isCorrect(group, 1, { 1: '   ' })).toBe(false)
    expect(isCorrect(group, 1, {})).toBe(false)
  })

  it('rejects numbers outside the group', () => {
    expect(isCorrect(group, 9, { 9: 'river bank' })).toBe(false)
  })

  it('rejects an answer over the word limit even if listed', () => {
    expect(isCorrect(gapFill({ '1': ['three big dogs'] }), 1, { 1: 'three big dogs' })).toBe(false)
  })

  it('handles numbers under the limit', () => {
    expect(isCorrect(gapFill({ '1': ['3 dogs'] }), 1, { 1: '3 dogs' })).toBe(true)
    const noNumbers = gapFill({ '1': ['3 dogs'] }, { maxWords: 2, allowNumber: false })
    expect(isCorrect(noNumbers, 1, { 1: '3 dogs' })).toBe(false)
  })

  it('allows at most one number', () => {
    const wide = { maxWords: 3, allowNumber: true }
    expect(isCorrect(gapFill({ '1': ['3 4 dogs'] }, wide), 1, { 1: '3 4 dogs' })).toBe(false)
  })

  it('works for short-answer and diagram-label', () => {
    const short: QuestionGroup = {
      ...base,
      type: 'short-answer',
      wordLimit: limit2,
      questions: [{ number: 5, prompt: 'p', answer: ['Paris'] }]
    }
    const diagram: QuestionGroup = {
      ...base,
      type: 'diagram-label',
      wordLimit: limit2,
      image: { src: 'a.png', alt: '' },
      labels: [{ number: 6, x: 1, y: 1, answer: ['valve'] }]
    }
    expect(isCorrect(short, 5, { 5: ' paris ' })).toBe(true)
    expect(isCorrect(diagram, 6, { 6: 'Valve' })).toBe(true)
  })
})

describe('choice answers', () => {
  const tfng: QuestionGroup = {
    ...base,
    type: 'tfng',
    questions: [{ number: 1, statement: 's', answer: 'NOT GIVEN' }]
  }

  it('compares tfng labels', () => {
    expect(isCorrect(tfng, 1, { 1: 'NOT GIVEN' })).toBe(true)
    expect(isCorrect(tfng, 1, { 1: 'not given' })).toBe(true)
    expect(isCorrect(tfng, 1, { 1: 'FALSE' })).toBe(false)
  })

  it('compares matching and word-bank keys case-insensitively', () => {
    const matching: QuestionGroup = {
      ...base,
      type: 'matching',
      options: [
        { key: 'A', text: 'a' },
        { key: 'B', text: 'b' }
      ],
      allowReuse: false,
      questions: [{ number: 2, prompt: 'p', answer: 'B' }]
    }
    const bank: QuestionGroup = {
      ...base,
      type: 'word-bank',
      options: [
        { key: 'A', text: 'a' },
        { key: 'B', text: 'b' }
      ],
      lines: ['{{3}}'],
      answers: { '3': 'A' }
    }
    expect(isCorrect(matching, 2, { 2: ' b ' })).toBe(true)
    expect(isCorrect(matching, 2, { 2: 'A' })).toBe(false)
    expect(isCorrect(bank, 3, { 3: 'a' })).toBe(true)
  })

  it('scores mcq-single', () => {
    const mcq: QuestionGroup = {
      ...base,
      type: 'mcq-single',
      questions: [
        {
          number: 4,
          prompt: 'p',
          options: [
            { key: 'A', text: 'a' },
            { key: 'B', text: 'b' }
          ],
          answer: 'A'
        }
      ]
    }
    expect(isCorrect(mcq, 4, { 4: 'A' })).toBe(true)
    expect(isCorrect(mcq, 4, { 4: 'B' })).toBe(false)
  })
})

describe('mcq-multi', () => {
  const group: QuestionGroup = {
    ...base,
    type: 'mcq-multi',
    numbers: [14, 15],
    prompt: 'p',
    options: ['A', 'B', 'C', 'D'].map((key) => ({ key, text: key })),
    answer: ['B', 'D']
  }

  it('accepts the picks in any order', () => {
    const responses = { 14: 'D', 15: 'B' }
    expect(isCorrect(group, 14, responses)).toBe(true)
    expect(isCorrect(group, 15, responses)).toBe(true)
  })

  it('marks only the correct picks', () => {
    const responses = { 14: 'B', 15: 'C' }
    expect(isCorrect(group, 14, responses)).toBe(true)
    expect(isCorrect(group, 15, responses)).toBe(false)
  })

  it('counts a lone pick in the second box', () => {
    expect(isCorrect(group, 15, { 15: 'B' })).toBe(true)
    expect(isCorrect(group, 14, { 15: 'B' })).toBe(false)
    expect(isCorrect(group, 15, { 14: '', 15: 'B' })).toBe(true)
    expect(isCorrect(group, 14, { 14: '', 15: 'B' })).toBe(false)
  })

  it('does not mark a wrong pick correct', () => {
    const responses = { 14: 'C', 15: 'B' }
    expect(isCorrect(group, 14, responses)).toBe(false)
    expect(isCorrect(group, 15, responses)).toBe(true)
  })

  it('scores each box on its own pick', () => {
    const three: QuestionGroup = {
      ...base,
      type: 'mcq-multi',
      numbers: [14, 15, 16],
      prompt: 'p',
      options: ['A', 'B', 'C', 'D'].map((key) => ({ key, text: key })),
      answer: ['B', 'C', 'D']
    }
    const responses = { 14: 'A', 15: 'B', 16: 'D' }
    expect(isCorrect(three, 14, responses)).toBe(false)
    expect(isCorrect(three, 15, responses)).toBe(true)
    expect(isCorrect(three, 16, responses)).toBe(true)
  })

  it('counts duplicate picks once', () => {
    const responses = { 14: 'B', 15: 'B' }
    expect(isCorrect(group, 14, responses)).toBe(true)
    expect(isCorrect(group, 15, responses)).toBe(false)
  })
})

describe('expectedAnswer', () => {
  it('joins typed alternatives with a slash', () => {
    expect(expectedAnswer(gapFill({ '1': ['(the) bank', 'shore'] }), 1)).toBe('(the) bank / shore')
  })

  it('lists every mcq-multi answer for each of its numbers', () => {
    const group: QuestionGroup = {
      ...base,
      type: 'mcq-multi',
      numbers: [1, 2],
      prompt: 'p',
      options: ['A', 'B', 'C'].map((key) => ({ key, text: key })),
      answer: ['A', 'C']
    }
    expect(expectedAnswer(group, 2)).toBe('A, C')
  })
})

describe('scoreResponses', () => {
  const tf = (number: number): QuestionGroup => ({
    ...base,
    type: 'tfng',
    questions: [{ number, statement: 's', answer: 'TRUE' }]
  })
  const passages: Passage[] = [
    { id: 'p1', title: 'One', blocks: [], groups: [tf(1), gapFill({ '2': ['river'] })] },
    { id: 'p2', title: 'Two', blocks: [], groups: [tf(3)] },
    { id: 'p3', title: 'Three', blocks: [], groups: [tf(4)] }
  ]

  it('counts correct answers and reports unanswered as null', () => {
    const result = scoreResponses(passages, { 1: 'TRUE', 2: 'lake', 3: 'TRUE' })
    expect(result.raw).toBe(2)
    expect(result.total).toBe(4)
    expect(result.perQuestion[1]).toEqual({ correct: true, given: 'TRUE', expected: 'TRUE' })
    expect(result.perQuestion[2]).toEqual({ correct: false, given: 'lake', expected: 'river' })
    expect(result.perQuestion[4]).toEqual({ correct: false, given: null, expected: 'TRUE' })
  })
})
