// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ToastProvider } from '../../src/renderer/components/Toast'
import { Results } from '../../src/renderer/screens/Results/Results'
import { ResultsList } from '../../src/renderer/screens/Results/ResultsList'
import type { Attempt } from '../../src/shared/attempts'
import type { Test } from '../../src/shared/content/schema'

const getAttempt = vi.fn()
const getTest = vi.fn()
const list = vi.fn()

vi.mock('../../src/renderer/api', () => ({
  api: {
    content: { getTest: () => getTest() },
    attempts: { get: () => getAttempt(), list: () => list() }
  }
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const test = {
  formatVersion: 1,
  id: 'sample',
  title: 'Sample',
  kind: 'academic',
  reading: {
    passages: [
      {
        id: 'p1',
        title: 'First',
        blocks: [],
        groups: [
          {
            id: 'g1',
            type: 'tfng',
            instructions: '',
            questions: [
              { number: 1, statement: 'One', answer: 'TRUE', explanation: 'Because of line two.' },
              { number: 2, statement: 'Two', answer: 'FALSE' }
            ]
          }
        ]
      }
    ]
  }
} as unknown as Test

function makeAttempt(result: Attempt['result'], responses = { 1: 'TRUE', 2: 'TRUE' }): Attempt {
  return {
    id: 'a1',
    testId: 'sample',
    testTitle: 'Sample',
    section: 'reading',
    mode: 'exam',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    session: {
      section: 'reading',
      mode: 'exam',
      partIds: ['p1'],
      status: 'submitted',
      timeLimitMs: null,
      remainingMs: null,
      responses,
      flagged: [],
      checkedPartIds: [],
      currentPartIndex: 0,
      currentQuestion: 1,
      annotations: [],
      audio: null
    },
    result
  }
}

function renderResults(attempt: Attempt): void {
  getAttempt.mockResolvedValue(attempt)
  getTest.mockResolvedValue(test)
  render(
    <MemoryRouter initialEntries={['/results/a1']}>
      <ToastProvider>
        <Routes>
          <Route path="results/:attemptId" element={<Results />} />
          <Route path="session/:attemptId" element={<p>session screen</p>} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>
  )
}

describe('Results', () => {
  it('counts up to the band', async () => {
    renderResults(makeAttempt({ raw: 30, total: 40, band: 7 }))
    await waitFor(() => expect(screen.getByText('7', { selector: '[aria-hidden]' })).toBeVisible())
    expect(screen.getByLabelText('7')).toBeInTheDocument()
  })

  it('shows raw score when there is no band', async () => {
    renderResults(makeAttempt({ raw: 18, total: 27, band: null }))
    expect(await screen.findByText('18 / 27')).toBeInTheDocument()
  })

  it('lists every question and hides correct ones on filter', async () => {
    renderResults(makeAttempt({ raw: 1, total: 2, band: null }))
    await screen.findByText('Passage 1 — 1 / 2')
    expect(screen.getAllByRole('row')).toHaveLength(3)
    fireEvent.click(screen.getByRole('switch', { name: 'Mistakes only' }))
    expect(screen.getAllByRole('row')).toHaveLength(2)
    expect(screen.queryByRole('img', { name: 'Correct' })).not.toBeInTheDocument()
  })

  it('shows an em dash for unanswered questions and expands explanations', async () => {
    renderResults(makeAttempt({ raw: 0, total: 2, band: null }, { 2: 'TRUE' } as never))
    await screen.findByText('Passage 1 — 0 / 2')
    expect(screen.getByText('—')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Explanation' }))
    expect(screen.getByText('Because of line two.')).toBeInTheDocument()
  })

  it('labels a listening result by section and part', async () => {
    const attempt = makeAttempt({ raw: 1, total: 2, band: null })
    attempt.section = 'listening'
    attempt.session.section = 'listening'
    attempt.session.partIds = ['l1']
    const listeningTest = {
      ...test,
      listening: {
        parts: [{ ...test.reading!.passages[0], id: 'l1', title: 'Booking call' }]
      }
    } as unknown as Test
    getAttempt.mockResolvedValue(attempt)
    getTest.mockResolvedValue(listeningTest)
    render(
      <MemoryRouter initialEntries={['/results/a1']}>
        <ToastProvider>
          <Routes>
            <Route path="results/:attemptId" element={<Results />} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>
    )
    expect(await screen.findByText('Part 1 — 1 / 2')).toBeInTheDocument()
    expect(screen.getByText('Booking call')).toBeInTheDocument()
    expect(screen.getByText('Listening')).toBeInTheDocument()
  })

  it('sends an unfinished attempt back to the session', async () => {
    renderResults(makeAttempt(null))
    expect(await screen.findByText('session screen')).toBeInTheDocument()
  })
})

describe('ResultsList', () => {
  it('lists finished attempts newest first and skips unfinished ones', async () => {
    const { session, ...rest } = makeAttempt(null)
    void session
    list.mockResolvedValue([
      {
        ...rest,
        id: 'old',
        testTitle: 'Old test',
        updatedAt: '2026-01-01T00:00:00Z',
        result: { raw: 20, total: 40, band: 5.5 }
      },
      {
        ...rest,
        id: 'new',
        testTitle: 'New test',
        updatedAt: '2026-02-01T00:00:00Z',
        result: { raw: 9, total: 13, band: null }
      },
      { ...rest, id: 'open', testTitle: 'Open test', result: null }
    ])
    render(
      <MemoryRouter>
        <ToastProvider>
          <ResultsList />
        </ToastProvider>
      </MemoryRouter>
    )
    const links = await screen.findAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/results/new', '/results/old'])
    expect(screen.getByText('9 / 13')).toBeInTheDocument()
    expect(screen.getByText('Band 5.5')).toBeInTheDocument()
  })

  it('names the section of each attempt', async () => {
    const { session, ...rest } = makeAttempt(null)
    void session
    list.mockResolvedValue([
      { ...rest, id: 'a', section: 'listening', result: { raw: 30, total: 40, band: 7 } },
      { ...rest, id: 'b', section: 'reading', result: { raw: 30, total: 40, band: 7 } }
    ])
    render(
      <MemoryRouter>
        <ToastProvider>
          <ResultsList />
        </ToastProvider>
      </MemoryRouter>
    )
    expect(await screen.findByText(/^Listening/)).toBeInTheDocument()
    expect(screen.getByText(/^Reading/)).toBeInTheDocument()
  })

  it('labels writing attempts with the band or Not graded', async () => {
    const { session, ...rest } = makeAttempt(null)
    void session
    const criterion = { band: 7, comment: '' }
    const grade = {
      model: 'm',
      gradedAt: '2026-02-01T00:00:00Z',
      wordCount: 200,
      taskResponse: criterion,
      coherence: criterion,
      lexical: criterion,
      grammar: criterion,
      strengths: [],
      improvements: []
    }
    const writing = {
      ...rest,
      section: 'writing',
      result: { raw: 0, total: 0, band: null }
    }
    list.mockResolvedValue([
      {
        ...writing,
        id: 'graded',
        updatedAt: '2026-02-01T00:00:00Z',
        grades: { 1: grade, 2: grade }
      },
      { ...writing, id: 'half', updatedAt: '2026-01-01T00:00:00Z', grades: { 1: grade } }
    ])
    render(
      <MemoryRouter>
        <ToastProvider>
          <ResultsList />
        </ToastProvider>
      </MemoryRouter>
    )
    expect(await screen.findByText('Band 7')).toBeInTheDocument()
    expect(screen.getByText('Not graded')).toBeInTheDocument()
    expect(screen.getAllByText(/^Writing/).length).toBe(2)
  })
})
