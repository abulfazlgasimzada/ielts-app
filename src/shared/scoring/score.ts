import type { Passage, QuestionGroup, WordLimit } from '../content/schema'
import { groupNumbers } from '../content/validate'
import { countWords, expandAlternatives, normalizeAnswer } from './normalize'

export type Responses = Record<number, string>

type Result = { correct: boolean; given: string | null; expected: string }

const sameKey = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()

function typedAnswers(group: QuestionGroup, n: number): string[] | undefined {
  switch (group.type) {
    case 'gap-fill':
      return group.answers[String(n)]
    case 'short-answer':
      return group.questions.find((q) => q.number === n)?.answer
    case 'diagram-label':
      return group.labels.find((label) => label.number === n)?.answer
    default:
      return undefined
  }
}

function withinLimit(response: string, limit: WordLimit): boolean {
  const { words, numbers } = countWords(response)
  if (words > limit.maxWords) return false
  return limit.allowNumber ? numbers <= 1 : numbers === 0
}

function typedCorrect(alternatives: string[], limit: WordLimit, response: string): boolean {
  if (!withinLimit(response, limit)) return false
  const given = normalizeAnswer(response)
  return alternatives.some((alt) =>
    expandAlternatives(alt).some((a) => normalizeAnswer(a) === given)
  )
}

function multiCorrect(
  group: QuestionGroup & { type: 'mcq-multi' },
  n: number,
  responses: Responses
): boolean {
  const picks = new Set<string>()
  for (const number of group.numbers) {
    const pick = (responses[number] ?? '').trim().toUpperCase()
    if (pick !== '') picks.add(pick)
  }
  const answers = group.answer.map((key) => key.toUpperCase())
  const correctPicks = [...picks].filter((pick) => answers.includes(pick)).length
  const answered = group.numbers.filter((number) => (responses[number] ?? '').trim() !== '')
  return answered.indexOf(n) < correctPicks
}

export function isCorrect(group: QuestionGroup, n: number, responses: Responses): boolean {
  const response = responses[n]
  if (response === undefined || response.trim() === '' || !groupNumbers(group).includes(n)) {
    return false
  }
  switch (group.type) {
    case 'mcq-multi':
      return multiCorrect(group, n, responses)
    case 'mcq-single':
    case 'tfng':
    case 'ynng':
    case 'matching': {
      const question = group.questions.find((q) => q.number === n)
      return question !== undefined && sameKey(question.answer, response)
    }
    case 'word-bank':
      return sameKey(group.answers[String(n)], response)
    case 'gap-fill':
    case 'short-answer':
    case 'diagram-label': {
      const alternatives = typedAnswers(group, n)
      return alternatives !== undefined && typedCorrect(alternatives, group.wordLimit, response)
    }
  }
}

export function expectedAnswer(group: QuestionGroup, n: number): string {
  switch (group.type) {
    case 'mcq-multi':
      return group.answer.join(', ')
    case 'word-bank':
      return group.answers[String(n)]
    case 'gap-fill':
    case 'short-answer':
    case 'diagram-label':
      return (typedAnswers(group, n) ?? []).join(' / ')
    default:
      return group.questions.find((q) => q.number === n)?.answer ?? ''
  }
}

export function scoreResponses(
  passages: Passage[],
  responses: Responses
): { raw: number; total: number; perQuestion: Record<number, Result> } {
  const perQuestion: Record<number, Result> = {}
  let raw = 0
  for (const group of passages.flatMap((passage) => passage.groups)) {
    for (const n of groupNumbers(group)) {
      const correct = isCorrect(group, n, responses)
      const given = responses[n]?.trim() ? responses[n] : null
      perQuestion[n] = { correct, given, expected: expectedAnswer(group, n) }
      if (correct) raw++
    }
  }
  return { raw, total: Object.keys(perQuestion).length, perQuestion }
}
