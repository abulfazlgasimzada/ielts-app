// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ExamScreen } from '../../src/renderer/exam/ExamScreen'
import { createSaveQueue } from '../../src/renderer/exam/saveQueue'
import { BottomNav } from '../../src/renderer/exam/shell/BottomNav'
import { timerText } from '../../src/renderer/exam/shell/formatTimer'
import { TopBar } from '../../src/renderer/exam/shell/TopBar'
import type { Attempt } from '../../src/shared/attempts'
import type { Test } from '../../src/shared/content/schema'
import { createSession, type SessionState } from '../../src/shared/exam/session'
import { DEFAULT_SETTINGS } from '../../src/shared/settings'

const passageRenders = vi.fn()
const getTest = vi.fn()
const getAttempt = vi.fn()
const save = vi.fn()
const setSettings = vi.fn()

vi.mock('../../src/renderer/api', () => ({
  api: {
    content: { getTest: () => getTest() },
    attempts: { get: () => getAttempt(), save: (a: Attempt) => save(a) },
    settings: {
      get: () => Promise.resolve(DEFAULT_SETTINGS),
      set: (patch: unknown) => Promise.resolve(setSettings(patch))
    }
  }
}))

vi.mock('../../src/renderer/exam/passage/PassagePane', async () => {
  const { memo } = await import('react')
  return {
    PassagePane: memo(function PassagePane({ passage }: { passage: { title: string } }) {
      passageRenders()
      return <h2>{passage.title}</h2>
    })
  }
})

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.clearAllMocks()
})

function makeTest(sizes = [13, 13, 14]): Test {
  let next = 1
  const passages = sizes.map((size, i) => ({
    id: `p${i + 1}`,
    title: `Passage ${i + 1}`,
    blocks: [{ id: `b${i + 1}`, type: 'paragraph' as const, text: `Text of passage ${i + 1}` }],
    groups: [
      {
        id: `g${i + 1}`,
        type: 'tfng' as const,
        instructions: 'Choose.',
        questions: Array.from({ length: size }, () => ({
          number: next++,
          statement: 's',
          answer: 'TRUE' as const
        }))
      }
    ]
  }))
  return {
    formatVersion: 1,
    id: 't',
    title: 'Fixture test',
    kind: 'academic',
    reading: { passages }
  }
}

const test = makeTest()

function running(mode: 'practice' | 'exam', patch: Partial<SessionState> = {}): SessionState {
  return {
    ...createSession(test, { section: 'reading', mode, timerEnabled: true }),
    status: 'running',
    ...patch
  }
}

describe('timerText', () => {
  it('formats minutes, seconds and overtime', () => {
    expect(timerText(3_600_000)).toBe('60 minutes left')
    expect(timerText(299_000)).toBe('04:59 left')
    expect(timerText(-61_000)).toBe('+01:01')
  })
})

describe('TopBar', () => {
  const props = {
    candidateName: 'Aysel',
    canPause: true,
    remainingMs: 3_600_000,
    timerHidden: false,
    onToggleTimer: vi.fn(),
    onOpenSettings: vi.fn(),
    onPause: vi.fn(),
    onExit: vi.fn()
  }

  it('shows the timer text and candidate', () => {
    render(<TopBar {...props} mode="exam" />)
    expect(screen.getByText('60 minutes left')).toBeInTheDocument()
    expect(screen.getByText('Aysel – xxxxx')).toBeInTheDocument()
  })

  it('has no Pause or Exit in exam mode', () => {
    render(<TopBar {...props} mode="exam" />)
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Exit' })).toBeNull()
  })

  it('has Pause in practice mode and hides the timer when asked', () => {
    render(<TopBar {...props} mode="practice" remainingMs={-61_000} timerHidden />)
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()
    expect(screen.queryByText('+01:01')).toBeNull()
  })

  it('shows no timer when the practice timer is off', () => {
    render(<TopBar {...props} mode="practice" remainingMs={null} />)
    expect(screen.queryByRole('button', { name: 'Hide timer' })).toBeNull()
  })
})

describe('BottomNav', () => {
  const noop = vi.fn()

  it('shows answered counts for collapsed parts', () => {
    const state = running('exam', { responses: { 14: 'TRUE', 15: 'FALSE', 20: 'TRUE' } })
    render(<BottomNav test={test} state={state} dispatch={noop} onSubmit={noop} onFinish={noop} />)
    expect(screen.getByRole('button', { name: /Part 2/ }).textContent).toBe('Part 2   3 of 13')
  })

  it('jumps to a question from the open part', () => {
    const dispatch = vi.fn()
    const state = running('exam', { currentPartIndex: 1, currentQuestion: 14 })
    render(
      <BottomNav test={test} state={state} dispatch={dispatch} onSubmit={noop} onFinish={noop} />
    )
    fireEvent.click(screen.getByRole('button', { name: 'Question 15' }))
    expect(dispatch).toHaveBeenCalledWith({ type: 'goToQuestion', number: 15 })
  })

  it('toggles the review flag for the current question', () => {
    const dispatch = vi.fn()
    const state = running('exam', { currentQuestion: 3 })
    render(
      <BottomNav test={test} state={state} dispatch={dispatch} onSubmit={noop} onFinish={noop} />
    )
    fireEvent.click(screen.getByLabelText('Review'))
    expect(dispatch).toHaveBeenCalledWith({ type: 'toggleFlag', number: 3 })
  })
})

describe('createSaveQueue', () => {
  it('never runs two writes at once and keeps only the latest pending one', async () => {
    let active = 0
    let maxActive = 0
    const written: string[] = []
    const queue = createSaveQueue(async (attempt) => {
      active++
      maxActive = Math.max(maxActive, active)
      await new Promise((resolve) => setTimeout(resolve, 5))
      written.push(attempt.id)
      active--
    })
    const attempt = (id: string): Attempt => ({ id }) as Attempt
    await Promise.all([
      queue.push(attempt('a')),
      queue.push(attempt('b')),
      queue.push(attempt('c'))
    ])
    expect(maxActive).toBe(1)
    expect(written).toEqual(['a', 'c'])
  })
})

describe('createSaveQueue pushNow', () => {
  it('writes immediately while another write is in flight', async () => {
    const started: string[] = []
    const queue = createSaveQueue(async (attempt) => {
      started.push(attempt.id)
      await new Promise((resolve) => setTimeout(resolve, 5))
    })
    const attempt = (id: string): Attempt => ({ id }) as Attempt
    const first = queue.push(attempt('a'))
    const urgent = queue.pushNow(attempt('b'))
    expect(started).toEqual(['a', 'b'])
    await Promise.all([first, urgent])
  })
})

describe('ExamScreen', () => {
  function storedAttempt(session: SessionState): Attempt {
    return {
      id: 'att-1',
      testId: 't',
      testTitle: 'Fixture test',
      section: 'reading',
      mode: session.mode,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      session,
      result: null
    }
  }

  function renderScreen(session: SessionState): void {
    getTest.mockResolvedValue(test)
    getAttempt.mockResolvedValue(storedAttempt(session))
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

  it('shows a loaded running attempt as paused until Continue is pressed', async () => {
    renderScreen(running('exam'))
    expect(await screen.findByText('Your test was interrupted. Continue when ready.')).toBeVisible()
    await waitFor(() => expect(save.mock.calls.at(-1)?.[0].session.status).toBe('paused'))

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(save.mock.calls.at(-1)?.[0].session.status).toBe('running'))
    expect(screen.queryByText('Your test was interrupted. Continue when ready.')).toBeNull()
  })

  it('does not re-render the passage when the timer ticks', async () => {
    renderScreen(running('practice', { remainingMs: 299_500, timeLimitMs: 300_000 }))
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('04:59 left')).toBeInTheDocument()
    const before = passageRenders.mock.calls.length
    expect(await screen.findByText('04:58 left', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(passageRenders.mock.calls.length).toBe(before)
  })

  it('starts a fresh attempt from the ready screen', async () => {
    renderScreen(createSession(test, { section: 'reading', mode: 'exam' }))
    expect(await screen.findByText('60 minutes · no pause · auto-submit')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Start test' }))
    expect(await screen.findByText('Read the text and answer questions 1–13.')).toBeInTheDocument()
  })

  it('submits after confirmation and opens the results', async () => {
    renderScreen({ ...createSession(test, { section: 'reading', mode: 'exam' }), status: 'paused' })
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }))
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(screen.getByText('Submit your answers?')).toBeInTheDocument()
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Submit' }))
    expect(await screen.findByText('results screen')).toBeInTheDocument()
    expect(save.mock.calls.at(-1)?.[0].result).not.toBeNull()
  })

  describe('with fake timers', () => {
    const toFake = [
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
      'performance',
      'Date'
    ] as const

    async function advance(ms: number): Promise<void> {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(ms)
      })
    }

    async function startRunning(session: SessionState): Promise<() => void> {
      vi.useFakeTimers({ toFake: [...toFake] })
      getTest.mockResolvedValue(test)
      getAttempt.mockResolvedValue(storedAttempt(session))
      save.mockResolvedValue(undefined)
      const view = render(
        <MemoryRouter initialEntries={['/session/att-1']}>
          <Routes>
            <Route path="session/:attemptId" element={<ExamScreen />} />
            <Route path="results/:attemptId" element={<p>results screen</p>} />
          </Routes>
        </MemoryRouter>
      )
      await advance(50)
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
      await advance(0)
      return view.unmount
    }

    it('shows the time-up dialog on auto-submit, then opens the results after 5 s', async () => {
      await startRunning(running('exam', { remainingMs: 1000 }))
      await advance(1500)
      expect(screen.getByText('Time is up. Your answers have been submitted.')).toBeVisible()
      expect(screen.queryByText('results screen')).toBeNull()
      await advance(5000)
      expect(screen.getByText('results screen')).toBeInTheDocument()
    })

    it('saves at most once per 5 s while only ticks happen', async () => {
      await startRunning(running('practice', { remainingMs: 3_600_000, timeLimitMs: 3_600_000 }))
      const before = save.mock.calls.length
      await advance(12_000)
      const tickSaves = save.mock.calls.length - before
      expect(tickSaves).toBeGreaterThanOrEqual(1)
      expect(tickSaves).toBeLessThanOrEqual(2)
    })

    it('stops ticking after unmount', async () => {
      const unmount = await startRunning(running('practice', { remainingMs: 3_600_000 }))
      unmount()
      expect(vi.getTimerCount()).toBe(0)
    })
  })
})
