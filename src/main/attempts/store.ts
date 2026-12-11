import { mkdir, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { attemptSchema } from '../../shared/attempts'
import type { Attempt, AttemptSummary } from '../../shared/attempts'
import { readJsonSafe, writeJsonAtomic } from '../fs/atomic'

function parseAttempt(raw: unknown): Attempt | null {
  const parsed = attemptSchema.safeParse(raw)
  return parsed.success ? parsed.data : null
}

export type AttemptStore = {
  list(): Promise<AttemptSummary[]>
  get(id: string): Promise<Attempt | null>
  save(attempt: Attempt): Promise<void>
  remove(id: string): Promise<void>
  inProgress(): Promise<Attempt | null>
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
      return (await all()).map((a) => {
        const { session, ...summary } = a
        void session
        return summary
      })
    },
    get: (id: string): Promise<Attempt | null> => readJsonSafe(fileFor(id), parseAttempt),
    save: (attempt: Attempt): Promise<void> => writeJsonAtomic(fileFor(attempt.id), attempt),
    remove: (id: string): Promise<void> => rm(fileFor(id), { force: true }),
    async inProgress(): Promise<Attempt | null> {
      return (await all()).find((a) => a.result === null) ?? null
    }
  }
}
