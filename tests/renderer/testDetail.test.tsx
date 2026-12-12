// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ToastProvider } from '../../src/renderer/components/Toast'
import { TestDetail } from '../../src/renderer/screens/TestDetail/TestDetail'
import { Settings } from '../../src/renderer/screens/Settings/Settings'
import { DEFAULT_SETTINGS } from '../../src/shared/settings'
import type { Test } from '../../src/shared/content/schema'

const getTest = vi.fn()
const inProgress = vi.fn()
const save = vi.fn()
const remove = vi.fn()
const setSettings = vi.fn()

vi.mock('../../src/renderer/api', () => ({
  api: {
    content: { getTest: () => getTest() },
    attempts: {
      inProgressFor: () => inProgress(),
      save: (a: unknown) => save(a),
      remove: (id: string) => remove(id)
    },
    settings: {
      get: () => Promise.resolve(DEFAULT_SETTINGS),
      set: (patch: unknown) => setSettings(patch)
    },
    app: { version: () => Promise.resolve('1.2.3'), openExternal: vi.fn() }
  }
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const shortTest = {
  formatVersion: 1,
  id: 'short',
  title: 'Short test',
  kind: 'academic',
  reading: {
    passages: [
      { id: 'p1', title: 'First passage', blocks: [], groups: [] },
      { id: 'p2', title: 'Second passage', blocks: [], groups: [] }
    ]
  }
} as unknown as Test

function renderDetail(url = '/tests/short'): void {
  render(
    <MemoryRouter initialEntries={[url]}>
      <ToastProvider>
        <Routes>
          <Route path="tests/:id" element={<TestDetail />} />
          <Route path="session/:attemptId" element={<p>session screen</p>} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>
  )
}

describe('TestDetail', () => {
  it('disables Real exam for a test that is not exam eligible', async () => {
    getTest.mockResolvedValue(shortTest)
    inProgress.mockResolvedValue(null)
    renderDetail()
    const exam = await screen.findByRole('radio', { name: 'Real exam' })
    expect(exam).toBeDisabled()
  })

  it('saves a practice attempt and opens the session', async () => {
    getTest.mockResolvedValue(shortTest)
    inProgress.mockResolvedValue(null)
    save.mockResolvedValue(undefined)
    renderDetail()
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }))
    expect(await screen.findByText('session screen')).toBeInTheDocument()
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('asks before replacing an in-progress attempt', async () => {
    getTest.mockResolvedValue(shortTest)
    inProgress.mockResolvedValue({ id: 'old', testId: 'short' })
    remove.mockResolvedValue(undefined)
    save.mockResolvedValue(undefined)
    renderDetail()
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }))
    expect(await screen.findByText('Discard the previous attempt?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Discard and start' }))
    await waitFor(() => expect(remove).toHaveBeenCalledWith('old'))
    expect(await screen.findByText('session screen')).toBeInTheDocument()
  })
})

function listeningPart(id: string, n: number, durationSec: number): unknown {
  const questions = Array.from({ length: 10 }, (_, i) => ({
    number: (n - 1) * 10 + i + 1,
    statement: 'x',
    answer: 'TRUE'
  }))
  return {
    id,
    title: `Part ${n}`,
    audio: { src: `listening/${id}.m4a`, durationSec },
    groups: [{ id: `g${n}`, type: 'tfng', instructions: '', questions }]
  }
}

const bothTest = {
  ...shortTest,
  id: 'both',
  title: 'Both test',
  listening: {
    parts: [
      listeningPart('l1', 1, 310),
      listeningPart('l2', 2, 420),
      listeningPart('l3', 3, 480),
      listeningPart('l4', 4, 590)
    ]
  }
} as unknown as Test

describe('TestDetail listening', () => {
  it('switches between Reading and Listening when the test has both', async () => {
    getTest.mockResolvedValue(bothTest)
    inProgress.mockResolvedValue(null)
    renderDetail('/tests/both')
    expect(await screen.findByText('First passage')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'Listening' }))
    expect(screen.getByText(/^5:10 · 10 questions/)).toBeInTheDocument()
    expect(screen.queryByText('First passage')).toBeNull()
  })

  it('has no section switch for a reading-only test', async () => {
    getTest.mockResolvedValue(shortTest)
    inProgress.mockResolvedValue(null)
    renderDetail()
    await screen.findByText('First passage')
    expect(screen.queryByRole('radio', { name: 'Listening' })).toBeNull()
  })

  it('enables the real exam and shows the timing for a full listening test', async () => {
    getTest.mockResolvedValue(bothTest)
    inProgress.mockResolvedValue(null)
    renderDetail('/tests/both?section=listening')
    const exam = await screen.findByRole('radio', { name: 'Real exam' })
    expect(exam).toBeEnabled()
    fireEvent.click(exam)
    expect(screen.getByText('≈ 30 min + 2 min to check · 40 questions')).toBeInTheDocument()
  })

  it('starts a listening attempt with the section', async () => {
    getTest.mockResolvedValue(bothTest)
    inProgress.mockResolvedValue(null)
    save.mockResolvedValue(undefined)
    renderDetail('/tests/both?section=listening')
    fireEvent.click(await screen.findByRole('button', { name: 'Start' }))
    expect(await screen.findByText('session screen')).toBeInTheDocument()
    const saved = save.mock.calls[0][0] as { section: string; session: { section: string } }
    expect(saved.section).toBe('listening')
    expect(saved.session.section).toBe('listening')
  })
})

function writingTask(number: 1 | 2): unknown {
  return {
    id: `w${number}`,
    number,
    title: `Task ${number}`,
    prompt: [{ type: 'paragraph', id: 'b', text: 'Write.' }],
    minWords: number === 1 ? 150 : 250
  }
}

const writingTest = {
  ...shortTest,
  id: 'wr',
  title: 'Writing test',
  writing: { tasks: [writingTask(1), writingTask(2)] }
} as unknown as Test

describe('TestDetail writing', () => {
  it('adds a Writing tab and lists the tasks', async () => {
    getTest.mockResolvedValue(writingTest)
    inProgress.mockResolvedValue(null)
    renderDetail('/tests/wr')
    await screen.findByText('First passage')
    fireEvent.click(screen.getByRole('radio', { name: 'Writing' }))
    expect(screen.getByText('Task 1')).toBeInTheDocument()
    expect(screen.getAllByText('at least 150 words · about 20 minutes').length).toBe(1)
    expect(screen.queryByText('First passage')).toBeNull()
  })

  it('shows the exam text for a test with both tasks', async () => {
    getTest.mockResolvedValue(writingTest)
    inProgress.mockResolvedValue(null)
    renderDetail('/tests/wr?section=writing')
    const exam = await screen.findByRole('radio', { name: 'Real exam' })
    expect(exam).toBeEnabled()
    fireEvent.click(exam)
    expect(screen.getByText('60 minutes · 2 tasks')).toBeInTheDocument()
  })

  it('starts a practice attempt for the chosen task only', async () => {
    getTest.mockResolvedValue(writingTest)
    inProgress.mockResolvedValue(null)
    save.mockResolvedValue(undefined)
    renderDetail('/tests/wr?section=writing')
    fireEvent.click(await screen.findByRole('checkbox', { name: /Task 1/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(await screen.findByText('session screen')).toBeInTheDocument()
    const saved = save.mock.calls[0][0] as { section: string; session: { partIds: string[] } }
    expect(saved.section).toBe('writing')
    expect(saved.session.partIds).toEqual(['w2'])
  })
})

describe('TestDetail double click', () => {
  it('saves the attempt only once', async () => {
    getTest.mockResolvedValue(shortTest)
    inProgress.mockResolvedValue(null)
    save.mockReturnValue(new Promise(() => {}))
    renderDetail()
    const start = await screen.findByRole('button', { name: 'Start' })
    fireEvent.click(start)
    fireEvent.click(start)
    expect(save).toHaveBeenCalledTimes(1)
  })
})

describe('Settings', () => {
  it('flushes a pending url save on unmount', async () => {
    setSettings.mockResolvedValue(DEFAULT_SETTINGS)
    const view = render(
      <ToastProvider>
        <Settings />
      </ToastProvider>
    )
    const input = await screen.findByLabelText('Content address')
    fireEvent.change(input, { target: { value: 'https://example.com/manifest.json' } })
    view.unmount()
    expect(setSettings).toHaveBeenCalledWith({
      contentManifestUrl: 'https://example.com/manifest.json'
    })
  })

  it('rejects an http:// manifest url', async () => {
    render(
      <ToastProvider>
        <Settings />
      </ToastProvider>
    )
    const input = await screen.findByLabelText('Content address')
    fireEvent.change(input, { target: { value: 'http://example.com/manifest.json' } })
    fireEvent.blur(input)
    expect(await screen.findByText('The address must start with https://')).toBeInTheDocument()
    expect(setSettings).not.toHaveBeenCalled()
  })
})
