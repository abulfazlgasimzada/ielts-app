export const DEFAULT_CONTENT_MANIFEST_URL =
  'https://raw.githubusercontent.com/abulfazlgasimzada/ielts-content/main/manifest.json'

export const READING_EXAM_TIME_MS = 3_600_000
export const PRACTICE_MS_PER_PASSAGE = 20 * 60_000
export const PRACTICE_MS_PER_PART_LISTENING = 10 * 60_000
export const LISTENING_REVIEW_MS = 120_000

export const WRITING_EXAM_TIME_MS = 3_600_000
export const PRACTICE_MS_WRITING: Record<1 | 2, number> = { 1: 20 * 60_000, 2: 40 * 60_000 }
export const ESSAY_MAX_CHARS = 10_000
export const MIN_WORDS_TO_GRADE = 20
