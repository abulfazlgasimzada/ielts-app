import { useCallback, useEffect, useRef, useState } from 'react'
import { buildResult, type Attempt } from '../../shared/attempts'
import { sectionParts } from '../../shared/content/parts'
import type { Test } from '../../shared/content/schema'
import { sessionReducer, type SessionAction, type SessionState } from '../../shared/exam/session'
import { api } from '../api'
import { createSaveQueue } from './saveQueue'
import { createTimerStore, type TimerStore } from './timerStore'

const TICK_SAVE_MS = 5000

type Loaded = { test: Test; attempt: Attempt; state: SessionState }

export type SessionHandle = Loaded & {
  dispatch(action: SessionAction): void
  /** True once a submitted session (with its result) has been written. */
  saved: boolean
  saveFailed: boolean
  /** True when the submit happened during this visit, not in an earlier one. */
  justSubmitted: boolean
  /** Remaining time lives outside `state` so ticks do not re-render the screen. */
  timer: TimerStore
  /** Resolves true when the latest state was written. */
  flush(): Promise<boolean>
}

export type UseSession = SessionHandle | { loading: true } | { error: string }

async function loadAttempt(attemptId: string): Promise<Loaded> {
  const attempt = await api.attempts.get(attemptId)
  if (!attempt) throw new Error('Attempt not found')
  const test = await api.content.getTest(attempt.testId)
  const { partIds, currentPartIndex, section } = attempt.session
  const known = sectionParts(test, section).map((p) => p.id)
  const consistent =
    partIds.length > 0 &&
    currentPartIndex < partIds.length &&
    partIds.every((id) => known.includes(id))
  if (!consistent) throw new Error('Test does not match the saved attempt')
  return { test, attempt, state: attempt.session }
}

export function useSession(attemptId: string): UseSession {
  const [view, setView] = useState<Loaded | { error: string } | null>(null)
  const [saved, setSaved] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const [justSubmitted, setJustSubmitted] = useState(false)
  const [timer] = useState(() => createTimerStore(null))
  const latest = useRef<Loaded | null>(null)
  const lastSaveAt = useRef(0)
  const [queue] = useState(() => createSaveQueue((attempt) => api.attempts.save(attempt)))

  const persist = useCallback(
    async (immediate = false): Promise<boolean> => {
      const current = latest.current
      if (!current) return true
      const { test, attempt, state } = current
      const submitted = state.status === 'submitted'
      lastSaveAt.current = Date.now()
      try {
        const next = {
          ...attempt,
          session: state,
          updatedAt: new Date().toISOString(),
          result: submitted ? buildResult(test, state) : attempt.result
        }
        await (immediate ? queue.pushNow(next) : queue.push(next))
        setSaveFailed(false)
        if (submitted) setSaved(true)
        return true
      } catch {
        setSaveFailed(true)
        return false
      }
    },
    [queue]
  )

  const dispatch = useCallback(
    (action: SessionAction): void => {
      const current = latest.current
      if (!current) return
      const state = sessionReducer(current.test, current.state, action)
      if (state === current.state) return
      latest.current = { ...current, state }
      timer.set(state.remainingMs)
      if (state.status === 'submitted') setJustSubmitted(true)
      const tickOnly = action.type === 'tick' && state.status === current.state.status
      if (!tickOnly) setView(latest.current)
      if (!tickOnly || Date.now() - lastSaveAt.current >= TICK_SAVE_MS) void persist()
    },
    [persist, timer]
  )

  useEffect(() => {
    let cancelled = false
    loadAttempt(attemptId)
      .then((loaded) => {
        if (cancelled) return
        latest.current = loaded
        timer.set(loaded.state.remainingMs)
        setView(loaded)
        setSaved(loaded.state.status === 'submitted')
        dispatch({ type: 'restore' })
      })
      .catch(() => {
        if (!cancelled) setView({ error: "This attempt can't be opened." })
      })
    return () => {
      cancelled = true
    }
  }, [attemptId, dispatch, timer])

  useEffect(() => {
    const onBeforeUnload = (): void => void persist(true)
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [persist])

  if (view === null) return { loading: true }
  if ('error' in view) return view
  return {
    ...view,
    dispatch,
    saved,
    saveFailed,
    justSubmitted,
    timer,
    flush: () => persist()
  }
}
