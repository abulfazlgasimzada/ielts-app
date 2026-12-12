import { mkdir, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { attemptSchema } from '../../shared/attempts'
import type { Attempt, AttemptSummary } from '../../shared/attempts'
import { readJsonSafe, writeJsonAtomic } from '../fs/atomic'

function parseAttempt(raw: unknown): Attempt | null {
  const parsed = attemptSchema.safeParse(raw)
  return parsed.success ? parsed.data : null
}

const validId = (id: string): boolean => /^[A-Za-z0-9-]{1,64}$/.test(id)

// Everything except the session, so history, grades and full exams can be worked out from the list.
function toSummary(a: Attempt): AttemptSummary {
  const summary: Partial<Attempt> = { ...a }
  delete summary.session
  return summary as AttemptSummary
}

export type AttemptStore = {
  list(): Promise<AttemptSummary[]>
  get(id: string): Promise<Attempt | null>
  save(attempt: Attempt): Promise<void>
  remove(id: string): Promise<void>
  inProgress(): Promise<Attempt | null>
  inProgressFor(testId: string): Promise<Attempt | null>
}

export function createAttemptStore(dir: string): AttemptStore {
  const fileFor = (id: string): string => join(dir, `${id}.json`)

  async function all(): Promise<Attempt[]> {
    await mkdir(dir, { recursive: true })
    const names = (await readdir(dir)).filter((name) => name.endsWith('.json'))
    const attempts = await Promise.all(
      names.map((name) => readJsonSafe(join(dir, name), parseAttempt))
    )
    return attempts
      .filter((a): a is Attempt => a !== null)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  return {
    async list(): Promise<AttemptSummary[]> {
      return (await all()).map(toSummary)
    },
    get: async (id: string): Promise<Attempt | null> =>
      validId(id) ? readJsonSafe(fileFor(id), parseAttempt) : null,
    save: async (attempt: Attempt): Promise<void> => {
      if (!validId(attempt.id)) throw new Error('invalid attempt id')
      await writeJsonAtomic(fileFor(attempt.id), attempt)
    },
    remove: async (id: string): Promise<void> => {
      if (validId(id)) await rm(fileFor(id), { force: true })
    },
    // Full exam sections are reached through the "Continue full exam" banner, not here.
    async inProgress(): Promise<Attempt | null> {
      return (await all()).find((a) => a.result === null && !a.fullExamId) ?? null
    },
    async inProgressFor(testId: string): Promise<Attempt | null> {
      return (
        (await all()).find((a) => a.testId === testId && a.result === null && !a.fullExamId) ?? null
      )
    }
  }
}
