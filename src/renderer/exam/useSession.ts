import { useCallback, useEffect, useRef, useState } from 'react'
import { buildResult, type Attempt } from '../../shared/attempts'
import type { Test } from '../../shared/content/schema'
import { sessionReducer, type SessionAction, type SessionState } from '../../shared/exam/session'
import { api } from '../api'
import { createSaveQueue } from './saveQueue'

const TICK_SAVE_MS = 5000

type Loaded = { test: Test; attempt: Attempt; state: SessionState }

export type SessionHandle = Loaded & {
  dispatch(action: SessionAction): void
  /** True once a submitted session (with its result) has been written. */
  saved: boolean
  saveFailed: boolean
  flush(): Promise<void>
}

export type UseSession = SessionHandle | { loading: true } | { error: string }

async function loadAttempt(attemptId: string): Promise<Loaded> {
  const attempt = await api.attempts.get(attemptId)
  if (!attempt) throw new Error('Attempt not found')
  const test = await api.content.getTest(attempt.testId)
  const known = test.reading?.passages.map((p) => p.id) ?? []
  if (!attempt.session.passageIds.every((id) => known.includes(id))) {
    throw new Error('Test does not match the saved attempt')
  }
  return { test, attempt, state: attempt.session }
}

export function useSession(attemptId: string): UseSession {
  const [view, setView] = useState<Loaded | { error: string } | null>(null)
  const [saved, setSaved] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const latest = useRef<Loaded | null>(null)
  const lastSaveAt = useRef(0)
  const [queue] = useState(() => createSaveQueue((attempt) => api.attempts.save(attempt)))

  const persist = useCallback(async (): Promise<void> => {
    const current = latest.current
    if (!current) return
    const { test, attempt, state } = current
    const submitted = state.status === 'submitted'
    lastSaveAt.current = Date.now()
    try {
      await queue.push({
        ...attempt,
        session: state,
        updatedAt: new Date().toISOString(),
        result: submitted ? buildResult(test, state) : attempt.result
      })
      setSaveFailed(false)
      if (submitted) setSaved(true)
    } catch {
      setSaveFailed(true)
    }
  }, [queue])

  const dispatch = useCallback(
    (action: SessionAction): void => {
      const current = latest.current
      if (!current) return
      const state = sessionReducer(current.test, current.state, action)
      if (state === current.state) return
      latest.current = { ...current, state }
      setView(latest.current)
      const tickOnly = action.type === 'tick' && state.status !== 'submitted'
      if (!tickOnly || Date.now() - lastSaveAt.current >= TICK_SAVE_MS) void persist()
    },
    [persist]
  )

  useEffect(() => {
    let cancelled = false
    loadAttempt(attemptId)
      .then((loaded) => {
        if (cancelled) return
        latest.current = loaded
        setView(loaded)
        setSaved(loaded.state.status === 'submitted')
        dispatch({ type: 'restore' })
      })
      .catch(() => {
        if (!cancelled) setView({ error: 'This test could not be opened.' })
      })
    return () => {
      cancelled = true
    }
  }, [attemptId, dispatch])

  useEffect(() => {
    const onBeforeUnload = (): void => void persist()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [persist])

  if (view === null) return { loading: true }
  if ('error' in view) return view
  return { ...view, dispatch, saved, saveFailed, flush: persist }
}
