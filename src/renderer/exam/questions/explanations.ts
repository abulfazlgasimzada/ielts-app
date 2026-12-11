import type { QuestionGroup } from '../../../shared/content/schema'

export function explanationFor(group: QuestionGroup, n: number): string | undefined {
  switch (group.type) {
    case 'mcq-multi':
      return group.explanation
    case 'gap-fill':
    case 'word-bank':
      return group.explanations?.[String(n)]
    case 'diagram-label':
      return group.labels.find((label) => label.number === n)?.explanation
    default:
      return group.questions.find((q) => q.number === n)?.explanation
  }
}
