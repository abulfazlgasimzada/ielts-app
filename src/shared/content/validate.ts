import { FORMAT_VERSION, manifestSchema, testSchema } from './schema'
import { sectionParts } from './parts'
import type { Manifest, QuestionGroup, Test } from './schema'

export { isSafeRelativePath } from './schema'

type Validated<T extends object> = ({ ok: true } & T) | { ok: false; errors: string[] }

const numeric = (a: number, b: number): number => a - b

function formatPath(path: PropertyKey[]): string {
  return path.reduce<string>((out, part) => {
    if (typeof part === 'number') return `${out}[${part}]`
    return out === '' ? String(part) : `${out}.${String(part)}`
  }, '')
}

function describe(path: PropertyKey[], message: string): string {
  const where = formatPath(path)
  return where === '' ? message : `${where}: ${message}`
}

function newerFormat(json: unknown): boolean {
  const version = (json as { formatVersion?: unknown } | null)?.formatVersion
  return typeof version === 'number' && version > FORMAT_VERSION
}

const newerAppError = 'formatVersion: This test needs a newer app version'

function gapNumbers(g: QuestionGroup & { type: 'gap-fill' | 'word-bank' }): number[] {
  return Object.keys(g.answers).map(Number).sort(numeric)
}

export function groupNumbers(g: QuestionGroup): number[] {
  switch (g.type) {
    case 'mcq-multi':
      return [...g.numbers]
    case 'gap-fill':
    case 'word-bank':
      return gapNumbers(g)
    case 'diagram-label':
      return g.labels.map((label) => label.number)
    default:
      return g.questions.map((question) => question.number)
  }
}

export function partNumbers(p: { groups: QuestionGroup[] }): number[] {
  return p.groups.flatMap(groupNumbers)
}

function isFullExam(parts: { groups: QuestionGroup[] }[]): boolean {
  const numbers = parts.flatMap(partNumbers).sort(numeric)
  return numbers.length === 40 && numbers.every((n, i) => n === i + 1)
}

export function isReadingExamEligible(t: Test): boolean {
  return t.reading !== undefined && isFullExam(t.reading.passages)
}

export function isListeningExamEligible(t: Test): boolean {
  return t.listening?.parts.length === 4 && isFullExam(t.listening.parts)
}

export function isWritingExamEligible(t: Test): boolean {
  const numbers = (t.writing?.tasks ?? []).map((task) => task.number).sort(numeric)
  return numbers.length === 2 && numbers[0] === 1 && numbers[1] === 2
}

const MIN_WORDS = { 1: 150, 2: 250 } as const

function checkWriting(test: Test): string[] {
  const errors: string[] = []
  const seen = new Set<number>()
  ;(test.writing?.tasks ?? []).forEach((task, i) => {
    const path = `writing.tasks[${i}]`
    if (seen.has(task.number)) errors.push(`${path}: duplicate task number ${task.number}`)
    seen.add(task.number)
    if (task.minWords !== MIN_WORDS[task.number]) {
      errors.push(`${path}.minWords: Task ${task.number} needs ${MIN_WORDS[task.number]}`)
    }
    const images = task.prompt.flatMap((block) => (block.type === 'image' ? [block.src] : []))
    for (const src of images) {
      if (!/\.(png|jpe?g)$/i.test(src)) {
        errors.push(`${path}.prompt: image "${src}" must be a .png or .jpg file`)
      }
    }
    if (task.number === 1 && test.kind === 'academic' && images.length !== 1) {
      errors.push(`${path}.prompt: Academic Task 1 needs one image`)
    }
  })
  return errors
}

function placeholders(texts: string[]): string[] {
  return texts.flatMap((text) => [...text.matchAll(/\{\{(\d+)\}\}/g)].map((m) => m[1]))
}

function checkGapKeys(path: string, found: string[], answerKeys: string[]): string[] {
  const errors: string[] = []
  for (const n of found) {
    if (!answerKeys.includes(n)) errors.push(`${path}: gap {{${n}}} has no answer`)
  }
  for (const key of answerKeys) {
    if (!found.includes(key)) errors.push(`${path}.answers.${key}: no {{${key}}} gap in the text`)
  }
  return errors
}

function duplicates(values: string[]): string[] {
  return values.filter((v, i) => values.indexOf(v) !== i)
}

function checkOptionKeys(path: string, options: { key: string }[]): string[] {
  return duplicates(options.map((o) => o.key)).map(
    (key) => `${path}.options: duplicate key "${key}"`
  )
}

function checkGroup(g: QuestionGroup, path: string): string[] {
  const errors: string[] = []
  const hasKey = (options: { key: string }[], key: string): boolean =>
    options.some((option) => option.key === key)

  switch (g.type) {
    case 'mcq-single':
      g.questions.forEach((q, i) => {
        errors.push(...checkOptionKeys(`${path}.questions[${i}]`, q.options))
        if (!hasKey(q.options, q.answer)) {
          errors.push(`${path}.questions[${i}].answer: "${q.answer}" is not one of the option keys`)
        }
      })
      break
    case 'mcq-multi':
      errors.push(...checkOptionKeys(path, g.options))
      for (const key of new Set(duplicates(g.answer))) {
        errors.push(`${path}.answer: duplicate answer "${key}"`)
      }
      if (g.answer.length !== g.numbers.length) {
        errors.push(`${path}.answer: expected ${g.numbers.length} answers, got ${g.answer.length}`)
      }
      g.answer.forEach((key, i) => {
        if (!hasKey(g.options, key)) {
          errors.push(`${path}.answer[${i}]: "${key}" is not one of the option keys`)
        }
      })
      break
    case 'matching':
      errors.push(...checkOptionKeys(path, g.options))
      if (!g.allowReuse) {
        for (const key of new Set(duplicates(g.questions.map((q) => q.answer)))) {
          errors.push(`${path}.questions: option "${key}" is used more than once`)
        }
      }
      g.questions.forEach((q, i) => {
        if (!hasKey(g.options, q.answer)) {
          errors.push(`${path}.questions[${i}].answer: "${q.answer}" is not one of the option keys`)
        }
      })
      break
    case 'gap-fill': {
      const texts = g.layout === 'table' ? (g.table ?? []).flat() : (g.lines ?? [])
      if (texts.length === 0) {
        errors.push(
          `${path}: layout "${g.layout}" needs ${g.layout === 'table' ? 'table' : 'lines'}`
        )
      }
      for (const n of Object.keys(g.explanations ?? {})) {
        if (!(n in g.answers)) errors.push(`${path}.explanations.${n}: no answer for question ${n}`)
      }
      errors.push(...checkGapKeys(path, placeholders(texts), Object.keys(g.answers)))
      break
    }
    case 'word-bank':
      errors.push(...checkOptionKeys(path, g.options))
      for (const n of Object.keys(g.explanations ?? {})) {
        if (!(n in g.answers)) errors.push(`${path}.explanations.${n}: no answer for question ${n}`)
      }
      errors.push(...checkGapKeys(path, placeholders(g.lines), Object.keys(g.answers)))
      for (const [n, key] of Object.entries(g.answers)) {
        if (!hasKey(g.options, key)) {
          errors.push(`${path}.answers.${n}: "${key}" is not one of the option keys`)
        }
      }
      break
  }
  return errors
}

const partLists = { reading: 'passages', listening: 'parts' } as const

function checkTest(test: Test): string[] {
  const errors: string[] = []
  for (const section of ['reading', 'listening'] as const) {
    const seen = new Set<number>()
    sectionParts(test, section).forEach((part, pi) => {
      part.groups.forEach((group, gi) => {
        const path = `${section}.${partLists[section]}[${pi}].groups[${gi}]`
        errors.push(...checkGroup(group, path))
        for (const n of groupNumbers(group)) {
          if (seen.has(n)) errors.push(`${path}: duplicate question ${n}`)
          seen.add(n)
        }
      })
    })
  }
  return [...errors, ...checkWriting(test)]
}

export function validateTest(json: unknown): Validated<{ test: Test }> {
  if (newerFormat(json)) return { ok: false, errors: [newerAppError] }
  const parsed = testSchema.safeParse(json)
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => describe(i.path, i.message)) }
  }
  const errors = checkTest(parsed.data)
  return errors.length > 0 ? { ok: false, errors } : { ok: true, test: parsed.data }
}

export function validateManifest(json: unknown): Validated<{ manifest: Manifest }> {
  if (newerFormat(json)) return { ok: false, errors: [newerAppError] }
  const parsed = manifestSchema.safeParse(json)
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => describe(i.path, i.message)) }
  }
  return { ok: true, manifest: parsed.data }
}
