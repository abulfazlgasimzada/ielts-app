// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { ToastProvider } from '../../src/renderer/components/Toast'
import { ExamScreen } from '../../src/renderer/exam/ExamScreen'
import { FullResults } from '../../src/renderer/screens/FullExam/FullResults'
import { NextSection } from '../../src/renderer/screens/FullExam/NextSection'
import { Home } from '../../src/renderer/screens/Home/Home'
import { Results } from '../../src/renderer/screens/Results/Results'
import { TestDetail } from '../../src/renderer/screens/TestDetail/TestDetail'
import { createSession } from '../../src/shared/exam/session'
import { DEFAULT_SETTINGS } from '../../src/shared/settings'
import type { Attempt } from '../../src/shared/attempts'
import type { Test } from '../../src/shared/content/schema'

let store: Attempt[] = []
let currentTest: Test | null

const save = vi.fn((a: Attempt) => {
  store = [...store.filter((x) => x.id !== a.id), a]
  return Promise.resolve()
})

vi.mock('../../src/renderer/api', () => ({
  api: {
    content: {
      getTest: () =>
        currentTest ? Promise.resolve(currentTest) : Promise.reject(new Error('not installed')),
      assetUrl: () => ''
    },
    attempts: {
      get: (id: string) => Promise.resolve(store.find((a) => a.id === id) ?? null),
      list: () => Promise.resolve(store.map((a) => ({ ...a, session: undefined }))),
      save: (a: Attempt) => save(a),
      remove: (id: string) => {
        store = store.filter((a) => a.id !== id)
        return Promise.resolve()
      },
      inProgress: () =>
        Promise.resolve(store.find((a) => a.result === null && !a.fullExamId) ?? null),
      inProgressFor: (testId: string) =>
        Promise.resolve(store.find((a) => a.testId === testId && a.result === null) ?? null)
    },
    settings: { get: () => Promise.resolve(DEFAULT_SETTINGS), set: () => Promise.resolve() },
    app: {
      version: () => Promise.resolve('1.0.0'),
      openExternal: vi.fn(),
      latestRelease: () => Promise.resolve(null),
      onUpdateAvailable: () => () => {}
    }
  }
}))

function questions(from: number, to: number): unknown[] {
  const out = []
  for (let n = from; n <= to; n++)
    out.push({ number: n, statement: `Statement ${n}`, answer: 'TRUE' })
  return out
}

function group(id: string, from: number, to: number): unknown {
  return { id, type: 'tfng', instructions: '', questions: questions(from, to) }
}

const fullTest = {
  formatVersion: 1,
  id: 'full',
  title: 'Full test',
  kind: 'academic',
  reading: {
    passages: [1, 2, 3, 4].map((i) => ({
      id: `r${i}`,
      title: `Passage ${i}`,
      blocks: [],
      groups: [group(`rg${i}`, i * 10 - 9, i * 10)]
    }))
  },
  listening: {
    parts: [1, 2, 3, 4].map((i) => ({
      id: `l${i}`,
      title: `Part ${i}`,
      audio: { src: `l${i}.mp3`, durationSec: 100 },
      groups: [group(`lg${i}`, i * 10 - 9, i * 10)]
    }))
  },
  writing: {
    tasks: [
      { id: 'w1', number: 1, title: 'Task 1', prompt: [], minWords: 150 },
      { id: 'w2', number: 2, title: 'Task 2', prompt: [], minWords: 250 }
    ]
  }
} as unknown as Test

const shortTest = {
  formatVersion: 1,
  id: 'short',
  title: 'Short test',
  kind: 'academic',
  reading: {
    passages: [
      {
        id: 'p1',
        title: 'First',
        blocks: [],
        groups: [group('g1', 1, 1)]
      }
    ]
  }
} as unknown as Test

const grade = (band: number): object => ({
  model: 'm',
  gradedAt: '2026-03-03T00:00:00Z',
  wordCount: 200,
  taskResponse: { band, comment: '' },
  coherence: { band, comment: '' },
  lexical: { band, comment: '' },
  grammar: { band, comment: '' },
  strengths: [],
  improvements: []
})

function attempt(
  section: 'listening' | 'reading' | 'writing',
  over: Partial<Attempt> = {}
): Attempt {
  const finished = over.result !== undefined ? over.result !== null : false
  const session = createSession(fullTest, { section, mode: 'exam', timerEnabled: true })
  return {
    id: `${section}-1`,
    testId: 'full',
    testTitle: 'Full test',
    section,
    mode: 'exam',
    fullExamId: 'fx1',
    createdAt: '2026-03-01T10:00:00Z',
    updatedAt: '2026-03-01T10:00:00Z',
    session: finished ? { ...session, status: 'submitted' } : session,
    result: null,
    ...over
  }
}

function Where(): React.JSX.Element {
  const location = useLocation()
  return <p data-testid="where">{location.pathname}</p>
}

function renderAt(url: string, strict = false): void {
  const tree = (
    <MemoryRouter initialEntries={[url]}>
      <ToastProvider>
        <Where />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="tests/:id" element={<TestDetail />} />
          <Route path="session/:attemptId" element={<ExamScreen />} />
          <Route path="full/:fullExamId" element={<NextSection />} />
          <Route path="full/:fullExamId/results" element={<FullResults />} />
          <Route path="results/:attemptId" element={<Results />} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>
  )
  render(strict ? <StrictMode>{tree}</StrictMode> : tree)
}

const where = (): string => screen.getByTestId('where').textContent ?? ''

beforeEach(() => {
  store = []
  currentTest = fullTest
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('TestDetail full exam card', () => {
  it('shows the card for a fully eligible test and starts Listening', async () => {
    renderAt('/tests/full')
    expect(
      await screen.findByText('Listening, Reading and Writing in one sitting · about 2 h 45 min')
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Start full exam' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    const saved = save.mock.calls[0][0]
    expect(saved.section).toBe('listening')
    expect(saved.mode).toBe('exam')
    expect(saved.fullExamId).toMatch(/^[A-Za-z0-9-]{1,64}$/)
    await waitFor(() => expect(where()).toBe(`/session/${saved.id}`))
  })

  it('hides the card for a test that is not fully eligible', async () => {
    currentTest = shortTest
    renderAt('/tests/short')
    await screen.findByRole('heading', { name: 'Short test' })
    expect(screen.queryByText(/in one sitting/)).not.toBeInTheDocument()
  })
})

describe('leaving a full exam section', () => {
  it('goes to the next section screen after submitting', async () => {
    currentTest = shortTest
    const session = createSession(shortTest, {
      section: 'reading',
      mode: 'exam',
      timerEnabled: true
    })
    store = [
      {
        ...attempt('reading', { id: 'r-short', testId: 'short', testTitle: 'Short test' }),
        session
      }
    ]
    renderAt('/session/r-short')
    fireEvent.click(await screen.findByRole('button', { name: 'Start test' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Submit' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(where()).toBe('/full/fx1'))
  })
})

describe('NextSection', () => {
  const finishedListening = (): Attempt =>
    attempt('listening', { result: { raw: 30, total: 40, band: 7 } })

  it('creates the Reading attempt with the same full exam id and a fresh 60 minute timer', async () => {
    store = [finishedListening()]
    renderAt('/full/fx1')
    expect(await screen.findByText('Listening is finished.')).toBeInTheDocument()
    expect(screen.getByText('Next: Reading · 60 minutes · 40 questions')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Start Reading' }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    const saved = save.mock.calls[0][0]
    expect(saved.section).toBe('reading')
    expect(saved.mode).toBe('exam')
    expect(saved.fullExamId).toBe('fx1')
    expect(saved.session.timeLimitMs).toBe(3_600_000)
    expect(saved.session.remainingMs).toBe(3_600_000)
    expect(saved.session.status).toBe('ready')
    await waitFor(() => expect(where()).toBe(`/session/${saved.id}`))
  })

  it('does not create a duplicate on double click', async () => {
    store = [finishedListening()]
    renderAt('/full/fx1', true)
    const button = await screen.findByRole('button', { name: 'Start Reading' })
    fireEvent.click(button)
    fireEvent.click(button)
    await waitFor(() => expect(where()).toMatch(/^\/session\//))
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('does not create a duplicate on a second visit', async () => {
    store = [finishedListening()]
    renderAt('/full/fx1')
    fireEvent.click(await screen.findByRole('button', { name: 'Start Reading' }))
    await waitFor(() => expect(where()).toMatch(/^\/session\//))
    cleanup()
    renderAt('/full/fx1')
    fireEvent.click(await screen.findByRole('button', { name: /Reading$/ }))
    await waitFor(() => expect(where()).toMatch(/^\/session\//))
    expect(save).toHaveBeenCalledTimes(1)
    expect(store.filter((a) => a.section === 'reading')).toHaveLength(1)
  })

  it('opens the Reading attempt that is already in progress', async () => {
    store = [finishedListening(), attempt('reading')]
    renderAt('/full/fx1')
    fireEvent.click(await screen.findByRole('button', { name: 'Continue Reading' }))
    await waitFor(() => expect(where()).toBe('/session/reading-1'))
    expect(save).not.toHaveBeenCalled()
  })

  it('redirects to the full results when the exam is done', async () => {
    store = [
      finishedListening(),
      attempt('reading', { result: { raw: 30, total: 40, band: 7 } }),
      attempt('writing', { result: { raw: 0, total: 0, band: null } })
    ]
    renderAt('/full/fx1')
    await waitFor(() => expect(where()).toBe('/full/fx1/results'))
  })
})

describe('section results during a pending full exam', () => {
  it('redirects to the full exam screen', async () => {
    store = [
      attempt('listening', { result: { raw: 30, total: 40, band: 7 } }),
      attempt('reading', { result: { raw: 30, total: 40, band: 7 } })
    ]
    renderAt('/results/reading-1')
    await waitFor(() => expect(where()).toBe('/full/fx1'))
  })

  it('stays reachable once the full exam is done', async () => {
    store = [
      attempt('listening', { result: { raw: 30, total: 40, band: 7 } }),
      attempt('reading', { result: { raw: 30, total: 40, band: 7 } }),
      attempt('writing', { result: { raw: 0, total: 0, band: null } })
    ]
    renderAt('/results/writing-1')
    await screen.findByRole('heading', { name: 'Full test' })
    expect(where()).toBe('/results/writing-1')
  })
})

describe('FullResults', () => {
  it('asks for Writing to be graded when it is not', async () => {
    store = [
      attempt('listening', { result: { raw: 30, total: 40, band: 7 } }),
      attempt('reading', { result: { raw: 30, total: 40, band: 6.5 } }),
      attempt('writing', { result: { raw: 0, total: 0, band: null } })
    ]
    renderAt('/full/fx1/results')
    expect(await screen.findByText('Grade Writing to see the overall band')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Grade Writing' })).toHaveAttribute(
      'href',
      '/results/writing-1'
    )
  })

  it('shows the estimated overall band', async () => {
    store = [
      attempt('listening', { result: { raw: 30, total: 40, band: 7 } }),
      attempt('reading', { result: { raw: 30, total: 40, band: 6.5 } }),
      attempt('writing', {
        result: { raw: 0, total: 0, band: null },
        grades: { '1': grade(6) as never, '2': grade(6) as never }
      })
    ]
    renderAt('/full/fx1/results')
    expect(await screen.findByText('Estimated overall (without Speaking)')).toBeInTheDocument()
    expect(screen.getByLabelText('6.5')).toBeInTheDocument()
  })

  it('sends a pending full exam back to the next section', async () => {
    store = [attempt('listening', { result: { raw: 30, total: 40, band: 7 } })]
    renderAt('/full/fx1/results')
    await waitFor(() => expect(where()).toBe('/full/fx1'))
  })
})

describe('Home', () => {
  it('shows one continue banner per pending full exam and no duplicate', async () => {
    store = [attempt('listening', { result: { raw: 30, total: 40, band: 7 } }), attempt('reading')]
    renderAt('/')
    expect(
      await screen.findByText('Continue full exam · Full test · next: Reading')
    ).toBeInTheDocument()
    expect(screen.queryByText('You have an unfinished test')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Continue full exam' }))
    await waitFor(() => expect(where()).toBe('/session/reading-1'))
  })

  it('goes to the next section screen when no attempt is running', async () => {
    store = [attempt('listening', { result: { raw: 30, total: 40, band: 7 } })]
    renderAt('/')
    fireEvent.click(await screen.findByRole('button', { name: 'Continue full exam' }))
    await waitFor(() => expect(where()).toBe('/full/fx1'))
  })

  it('keeps the regular banner for an ordinary attempt', async () => {
    store = [attempt('reading', { fullExamId: undefined })]
    renderAt('/')
    expect(await screen.findByText('You have an unfinished test')).toBeInTheDocument()
    expect(screen.queryByText(/Continue full exam/)).not.toBeInTheDocument()
  })
})

describe('discarding a full exam', () => {
  const listeningDone = (): Attempt =>
    attempt('listening', { result: { raw: 30, total: 40, band: 7 } })

  it('removes every attempt of the full exam from the next section screen', async () => {
    store = [
      listeningDone(),
      attempt('reading'),
      attempt('listening', { id: 'other', fullExamId: 'fx2' })
    ]
    renderAt('/full/fx1')
    fireEvent.click(await screen.findByRole('button', { name: 'Discard full exam' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Discard' }))
    await waitFor(() => expect(where()).toBe('/'))
    expect(store.map((a) => a.id)).toEqual(['other'])
  })

  it('offers discard when the test is no longer installed', async () => {
    currentTest = null
    store = [listeningDone()]
    renderAt('/full/fx1')
    expect(await screen.findByText('Could not open the full exam.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Start/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Discard full exam' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Discard' }))
    await waitFor(() => expect(store).toHaveLength(0))
  })

  it('discards from the Home banner', async () => {
    store = [listeningDone(), attempt('reading')]
    renderAt('/')
    fireEvent.click(await screen.findByRole('button', { name: 'Discard full exam' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Discard' }))
    await waitFor(() => expect(store).toHaveLength(0))
    await waitFor(() => expect(screen.queryByText(/Continue full exam ·/)).not.toBeInTheDocument())
  })

  it('shows only Discard on Home when the test is no longer installed', async () => {
    currentTest = null
    store = [listeningDone()]
    renderAt('/')
    expect(await screen.findByText(/no longer installed/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Continue full exam' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Discard full exam' })).toBeInTheDocument()
  })

  it('shows the regular resume banner next to the full exam banner for a separate practice attempt', async () => {
    store = [
      listeningDone(),
      attempt('reading'),
      attempt('reading', {
        id: 'practice',
        fullExamId: undefined,
        mode: 'practice',
        testTitle: 'Practice test'
      })
    ]
    renderAt('/')
    expect(
      await screen.findByText('Continue full exam · Full test · next: Reading')
    ).toBeInTheDocument()
    expect(await screen.findByText('You have an unfinished test')).toBeInTheDocument()
    expect(screen.getByText('Practice test')).toBeInTheDocument()
  })
})
