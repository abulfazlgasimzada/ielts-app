import type { Attempt } from '../../shared/attempts'

/**
 * Writes one attempt at a time. Pushes made while a write is in flight are
 * coalesced so only the latest one is written next.
 */
export function createSaveQueue(write: (attempt: Attempt) => Promise<void>): {
  push(attempt: Attempt): Promise<void>
  /** Writes right away, even if another write is in flight. For page unload. */
  pushNow(attempt: Attempt): Promise<void>
} {
  let pending: Attempt | null = null
  let running: Promise<void> | null = null

  async function drain(): Promise<void> {
    try {
      while (pending) {
        const next = pending
        pending = null
        await write(next)
      }
    } finally {
      running = null
    }
  }

  return {
    push(attempt) {
      pending = attempt
      running ??= drain()
      return running
    },
    pushNow(attempt) {
      pending = null
      return write(attempt)
    }
  }
}
