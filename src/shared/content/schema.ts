import { z } from 'zod'

export const FORMAT_VERSION = 1

export function isSafeRelativePath(p: string): boolean {
  if (p === '' || p.includes('\\') || p.startsWith('/') || /^[a-zA-Z]:/.test(p)) return false
  return !p.split('/').includes('..')
}

const safePath = z.string().refine(isSafeRelativePath, { message: 'unsafe path' })
const gapKey = z.string().regex(/^[1-9]\d*$/)
const questionNumber = z.number().int().positive()

const choiceSchema = z.strictObject({ key: z.string().min(1), text: z.string() })
const wordLimitSchema = z.strictObject({
  maxWords: z.number().int().positive(),
  allowNumber: z.boolean()
})

const blockSchema = z.discriminatedUnion('type', [
  z.strictObject({
    id: z.string(),
    type: z.literal('paragraph'),
    label: z.string().optional(),
    text: z.string()
  }),
  z.strictObject({ id: z.string(), type: z.literal('heading'), text: z.string() }),
  z.strictObject({ id: z.string(), type: z.literal('image'), src: safePath, alt: z.string() })
])

const base = { id: z.string(), instructions: z.string() }
const explanation = z.string().optional()

const questionGroupSchema = z.discriminatedUnion('type', [
  z.strictObject({
    ...base,
    type: z.literal('mcq-single'),
    questions: z.array(
      z.strictObject({
        number: questionNumber,
        prompt: z.string(),
        options: z.array(choiceSchema).min(2),
        answer: z.string(),
        explanation
      })
    )
  }),
  z.strictObject({
    ...base,
    type: z.literal('mcq-multi'),
    numbers: z.array(questionNumber).min(2),
    prompt: z.string(),
    options: z.array(choiceSchema).min(3),
    answer: z.array(z.string()),
    explanation
  }),
  z.strictObject({
    ...base,
    type: z.literal('tfng'),
    questions: z.array(
      z.strictObject({
        number: questionNumber,
        statement: z.string(),
        answer: z.enum(['TRUE', 'FALSE', 'NOT GIVEN']),
        explanation
      })
    )
  }),
  z.strictObject({
    ...base,
    type: z.literal('ynng'),
    questions: z.array(
      z.strictObject({
        number: questionNumber,
        statement: z.string(),
        answer: z.enum(['YES', 'NO', 'NOT GIVEN']),
        explanation
      })
    )
  }),
  z.strictObject({
    ...base,
    type: z.literal('matching'),
    optionsTitle: z.string().optional(),
    options: z.array(choiceSchema).min(2),
    allowReuse: z.boolean(),
    questions: z.array(
      z.strictObject({
        number: questionNumber,
        prompt: z.string(),
        answer: z.string(),
        explanation
      })
    )
  }),
  z.strictObject({
    ...base,
    type: z.literal('gap-fill'),
    title: z.string().optional(),
    wordLimit: wordLimitSchema,
    layout: z.enum(['text', 'table']),
    lines: z.array(z.string()).optional(),
    table: z.array(z.array(z.string())).optional(),
    answers: z.record(gapKey, z.array(z.string()).min(1)),
    explanations: z.record(gapKey, z.string()).optional()
  }),
  z.strictObject({
    ...base,
    type: z.literal('word-bank'),
    title: z.string().optional(),
    options: z.array(choiceSchema).min(2),
    lines: z.array(z.string()),
    answers: z.record(gapKey, z.string()),
    explanations: z.record(gapKey, z.string()).optional()
  }),
  z.strictObject({
    ...base,
    type: z.literal('short-answer'),
    wordLimit: wordLimitSchema,
    questions: z.array(
      z.strictObject({
        number: questionNumber,
        prompt: z.string(),
        answer: z.array(z.string()).min(1),
        explanation
      })
    )
  }),
  z.strictObject({
    ...base,
    type: z.literal('diagram-label'),
    wordLimit: wordLimitSchema,
    image: z.strictObject({ src: safePath, alt: z.string() }),
    labels: z.array(
      z.strictObject({
        number: questionNumber,
        x: z.number().min(0).max(100),
        y: z.number().min(0).max(100),
        answer: z.array(z.string()).min(1),
        explanation
      })
    )
  })
])

const passageSchema = z.strictObject({
  id: z.string(),
  title: z.string(),
  blocks: z.array(blockSchema),
  groups: z.array(questionGroupSchema)
})

const audioSchema = z.strictObject({
  src: safePath.refine((p) => /\.(m4a|mp3)$/i.test(p), {
    message: 'audio must be an .m4a or .mp3 file'
  }),
  durationSec: z.number().positive()
})

const listeningPartSchema = z.strictObject({
  id: z.string(),
  title: z.string(),
  audio: audioSchema,
  transcript: z.array(blockSchema).optional(),
  groups: z.array(questionGroupSchema)
})

const writingTaskSchema = z.strictObject({
  id: z.string(),
  number: z.union([z.literal(1), z.literal(2)]),
  title: z.string(),
  prompt: z.array(blockSchema),
  minWords: z.number().int().positive(),
  sampleAnswer: z.array(blockSchema).optional()
})

const testKind = z.enum(['academic', 'general'])

export const testSchema = z.strictObject({
  formatVersion: z.literal(FORMAT_VERSION),
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string(),
  kind: testKind,
  reading: z.strictObject({ passages: z.array(passageSchema).min(1) }).optional(),
  listening: z.strictObject({ parts: z.array(listeningPartSchema).min(1) }).optional(),
  writing: z.strictObject({ tasks: z.array(writingTaskSchema).min(1) }).optional()
})

const manifestFileSchema = z.strictObject({
  path: safePath,
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  size: z.number().int().nonnegative()
})

const manifestEntrySchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string(),
  kind: testKind,
  sections: z.array(z.enum(['reading', 'listening', 'writing'])),
  version: z.number().int().positive(),
  files: z.array(manifestFileSchema)
})

export const manifestSchema = z.strictObject({
  formatVersion: z.literal(FORMAT_VERSION),
  tests: z.array(manifestEntrySchema)
})

export type Choice = z.infer<typeof choiceSchema>
export type WordLimit = z.infer<typeof wordLimitSchema>
export type Block = z.infer<typeof blockSchema>
export type QuestionGroup = z.infer<typeof questionGroupSchema>
export type Passage = z.infer<typeof passageSchema>
export type ListeningPart = z.infer<typeof listeningPartSchema>
export type WritingTask = z.infer<typeof writingTaskSchema>
export type Test = z.infer<typeof testSchema>
export type ManifestFile = z.infer<typeof manifestFileSchema>
export type ManifestEntry = z.infer<typeof manifestEntrySchema>
export type Manifest = z.infer<typeof manifestSchema>
