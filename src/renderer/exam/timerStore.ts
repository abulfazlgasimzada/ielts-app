import { useSyncExternalStore } from 'react'

export type TimerStore = {
  get(): number | null
  set(value: number | null): void
  subscribe(listener: () => void): () => void
}

export function createTimerStore(initial: number | null): TimerStore {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set(next) {
      if (next === value) return
      value = next
      listeners.forEach((listener) => listener())
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
  }
}

export function useRemainingMs(store: TimerStore): number | null {
  return useSyncExternalStore(store.subscribe, store.get)
}
