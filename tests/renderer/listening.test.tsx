// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ExamScreen } from '../../src/renderer/exam/ExamScreen'
import type { Attempt } from '../../src/shared/attempts'
import type { Test } from '../../src/shared/content/schema'
import { createSession, type SessionState } from '../../src/shared/exam/session'
import { DEFAULT_SETTINGS } from '../../src/shared/settings'

type AudioOptions = {
  src: string | null
  startAtMs: number
  playing: boolean
  onProgress(ms: number): void
  onEnded(): void
  onError(): void
}

const audioCalls: AudioOptions[] = []
const getTest = vi.fn()
const getAttempt = vi.fn()
const save = vi.fn()

vi.mock('../../src/renderer/api', () => ({
  api: {
    content: { getTest: () => getTest() },
    attempts: { get: () => getAttempt(), save: (a: Attempt) => save(a) },
    settings: {
      get: () => Promise.resolve(DEFAULT_SETTINGS),
      set: () => Promise.resolve()
    }
  }
}))

vi.mock('../../src/renderer/exam/audio/useAudio', () => ({
  useAudio: (options: AudioOptions) => {
    audioCalls.push(options)
    return {
      positionMs: options.startAtMs,
      durationMs: 300_000,
      ready: true,
      isPlaying: options.playing,
      seek: vi.fn(),
      toggle: vi.fn()
    }
  }
}))

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.clearAllMocks()
  audioCalls.length = 0
})

function makeTest(): Test {
  let next = 1
  const parts = [1, 2, 3, 4].map((n) => ({
    id: `l${n}`,
    title: `Part ${n}`,
    audio: { src: `audio/part ${n}.mp3`, durationSec: 300 },
    transcript: [{ id: `t${n}`, type: 'paragraph' as const, text: `Transcript of part ${n}` }],
    groups: [
      {
        id: `g${n}`,
        type: 'tfng' as const,
        instructions: 'Choose.',
        questions: Array.from({ length: 10 }, () => ({
          number: next++,
          statement: `Statement ${next - 1}`,
          answer: 'TRUE' as const
        }))
      }
    ]
  }))
  return {
    formatVersion: 1,
    id: 't',
    title: 'Listening fixture',
    kind: 'academic',
    listening: { parts }
  }
}

const test = makeTest()

function session(mode: 'practice' | 'exam', patch: Partial<SessionState> = {}): SessionState {
  return {
    ...createSession(test, { section: 'listening', mode }),
    status: 'running',
    ...patch
  }
}

function renderAttempt(state: SessionState): void {
  getTest.mockResolvedValue(test)
  getAttempt.mockResolvedValue({
    id: 'att-1',
    testId: 't',
    testTitle: test.title,
    section: 'listening',
    mode: state.mode,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    session: state,
    result: null
  } satisfies Attempt)
  save.mockResolvedValue(undefined)
  render(
    <MemoryRouter initialEntries={['/session/att-1']}>
      <Routes>
        <Route path="session/:attemptId" element={<ExamScreen />} />
        <Route path="results/:attemptId" element={<p>results screen</p>} />
      </Routes>
    </MemoryRouter>
  )
}

// Loaded attempts come back paused; Continue starts the clock and the audio.
async function openAndContinue(state: SessionState): Promise<void> {
  renderAttempt(state)
  fireEvent.click(await screen.findByRole('button', { name: 'Continue' }))
  await screen.findByText(/Listen and answer questions/)
}

const lastAudio = (): AudioOptions => audioCalls[audioCalls.length - 1]

describe('listening exam', () => {
  it('has volume but no seek, play or skip controls', async () => {
    await openAndContinue(session('exam'))
    expect(screen.getByRole('slider', { name: 'Volume' })).toBeInTheDocument()
    expect(screen.queryByRole('slider', { name: 'Seek' })).toBeNull()
    expect(screen.queryByRole('button', { name: /play|pause|back 5|forward 5/i })).toBeNull()
    expect(screen.getByText('Part 1 audio is playing')).toBeVisible()
    expect(screen.getByText('Listen and answer questions 1–10.')).toBeVisible()
  })

  it('loads the audio through the content protocol', async () => {
    await openAndContinue(session('exam'))
    expect(lastAudio().src).toBe('ielts-content://test/t/audio/part%201.mp3')
    expect(lastAudio().playing).toBe(true)
  })

  it('keeps the start position steady while progress comes in', async () => {
    await openAndContinue(
      session('exam', { audio: { partIndex: 0, positionMs: 4000, finished: false } })
    )
    expect(lastAudio().startAtMs).toBe(4000)
    act(() => lastAudio().onProgress(9000))
    act(() => lastAudio().onProgress(10_000))
    expect(lastAudio().startAtMs).toBe(4000)
  })

  it('keeps the loaded position across a pause and resume in practice', async () => {
    await openAndContinue(
      session('practice', { audio: { partIndex: 0, positionMs: 4000, finished: false } })
    )
    act(() => lastAudio().onProgress(9000))
    fireEvent.click(screen.getAllByRole('button', { name: 'Pause' })[0])
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(lastAudio().playing).toBe(true))
    expect(lastAudio().startAtMs).toBe(4000)
  })

  it('moves the view to the next part when the audio ends', async () => {
    await openAndContinue(session('exam'))
    act(() => lastAudio().onEnded())
    expect(await screen.findByText('Listen and answer questions 11–20.')).toBeVisible()
    expect(screen.getByText('Part 2 audio is playing')).toBeVisible()
    expect(lastAudio().startAtMs).toBe(0)
    expect(lastAudio().src).toContain('part%202')
  })

  it('lets the student look at another part while the audio keeps playing', async () => {
    await openAndContinue(session('exam'))
    fireEvent.click(screen.getByRole('button', { name: /^Part 3/ }))
    expect(await screen.findByText('Listen and answer questions 21–30.')).toBeVisible()
    expect(screen.getByText('Part 1 audio is playing')).toBeVisible()
    expect(lastAudio().src).toContain('part%201')
  })

  it('shows the review banner once the audio has finished', async () => {
    await openAndContinue(
      session('exam', { audio: { partIndex: 3, positionMs: 300_000, finished: true } })
    )
    expect(screen.getByText('You have 2 minutes to check your answers.')).toBeVisible()
    expect(screen.queryByText(/audio is playing/)).toBeNull()
  })

  it('does not announce the audio before the exam has started', async () => {
    renderAttempt(session('exam', { status: 'ready' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Start test' }))
    expect(await screen.findByRole('button', { name: 'Continue' })).toBeVisible()
    expect(screen.queryByText(/audio is playing/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('Part 1 audio is playing')).toBeVisible()
  })

  it('shows a banner when the audio fails and still takes answers', async () => {
    await openAndContinue(session('exam'))
    act(() => lastAudio().onError())
    expect(
      await screen.findByText(
        'The audio for Part 1 could not be played. You can still answer the questions.'
      )
    ).toBeVisible()
    const first = screen.getAllByRole('radio', { name: 'TRUE' })[0]
    fireEvent.click(first)
    await waitFor(() => expect(first).toBeChecked())
  })

  it('moves on to the next part after the nominal time when the audio is broken', async () => {
    await openAndContinue(
      session('exam', { audio: { partIndex: 0, positionMs: 298_000, finished: false } })
    )
    vi.useFakeTimers()
    act(() => lastAudio().onError())
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500)
    })
    expect(screen.getByText('Listen and answer questions 11–20.')).toBeVisible()
  })
})

describe('listening practice', () => {
  it('shows the player controls', async () => {
    await openAndContinue(session('practice'))
    expect(screen.getByRole('button', { name: 'Back 5 seconds' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Forward 5 seconds' })).toBeInTheDocument()
    expect(screen.getByRole('slider', { name: 'Seek' })).toBeInTheDocument()
  })

  it('hides the transcript until the answers are checked', async () => {
    await openAndContinue(session('practice'))
    expect(screen.queryByText('Transcript of part 1')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))
    expect(await screen.findByText('Transcript of part 1')).toBeVisible()
  })

  it('loads the new part from the start when another part is picked', async () => {
    await openAndContinue(
      session('practice', { audio: { partIndex: 0, positionMs: 8000, finished: false } })
    )
    fireEvent.click(screen.getByRole('button', { name: /^Part 2/ }))
    await screen.findByText('Listen and answer questions 11–20.')
    expect(lastAudio().src).toContain('part%202')
    expect(lastAudio().startAtMs).toBe(0)
  })
})
