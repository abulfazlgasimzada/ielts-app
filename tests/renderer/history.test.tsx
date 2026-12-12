// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ToastProvider } from '../../src/renderer/components/Toast'
import { History } from '../../src/renderer/screens/History/History'
import type { Attempt, AttemptSummary } from '../../src/shared/attempts'
import type { Test } from '../../src/shared/content/schema'

const list = vi.fn()
const get = vi.fn()
const getTest = vi.fn()

vi.mock('../../src/renderer/api', () => ({
  api: {
    content: { getTest: (id: string) => getTest(id) },
    attempts: { get: (id: string) => get(id), list: () => list() }
  }
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const sampleTest = {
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
              { number: 1, statement: 'One', answer: 'TRUE' },
              { number: 2, statement: 'Two', answer: 'FALSE' }
            ]
          }
        ]
      }
    ]
  }
} as unknown as Test

function summary(over: Partial<AttemptSummary> & { id: string }): AttemptSummary {
  return {
    testId: 'sample',
    testTitle: 'Sample',
    section: 'reading',
    mode: 'exam',
    createdAt: '2026-03-01T10:00:00Z',
    updatedAt: '2026-03-01T10:00:00Z',
    result: { raw: 30, total: 40, band: 7 },
    ...over
  }
}

function renderHistory(): void {
  render(
    <MemoryRouter>
      <ToastProvider>
        <History />
      </ToastProvider>
    </MemoryRouter>
  )
}

const criterion = { band: 6, comment: '' }
const grade = {
  model: 'm',
  gradedAt: '2026-03-03T00:00:00Z',
  wordCount: 200,
  taskResponse: criterion,
  coherence: criterion,
  lexical: criterion,
  grammar: criterion,
  strengths: [],
  improvements: []
}

const threeSections = [
  summary({
    id: 'r1',
    section: 'reading',
    updatedAt: '2026-03-01T10:00:00Z',
    result: { raw: 28, total: 40, band: 6.5 }
  }),
  summary({
    id: 'r2',
    section: 'reading',
    updatedAt: '2026-03-10T10:00:00Z',
    result: { raw: 32, total: 40, band: 7 }
  }),
  summary({
    id: 'l1',
    section: 'listening',
    testTitle: 'Listen test',
    updatedAt: '2026-03-02T10:00:00Z',
    result: { raw: 30, total: 40, band: 7 }
  }),
  summary({
    id: 'l2',
    section: 'listening',
    testTitle: 'Listen test',
    updatedAt: '2026-03-12T10:00:00Z',
    result: { raw: 34, total: 40, band: 8 }
  }),
  summary({
    id: 'w1',
    section: 'writing',
    testTitle: 'Write test',
    updatedAt: '2026-03-05T10:00:00Z',
    result: { raw: 0, total: 0, band: null },
    grades: { 1: grade, 2: grade }
  }),
  summary({
    id: 'w2',
    section: 'writing',
    testTitle: 'Write test',
    updatedAt: '2026-03-15T10:00:00Z',
    result: { raw: 0, total: 0, band: null },
    grades: { 1: { ...grade, taskResponse: { band: 7, comment: '' } }, 2: grade }
  })
]

function lines(container: HTMLElement): string[] {
  return [...container.querySelectorAll('path[data-series]')].map(
    (p) => p.getAttribute('data-series') ?? ''
  )
}

describe('History', () => {
  it('shows the empty state when nothing is finished', async () => {
    list.mockResolvedValue([summary({ id: 'open', result: null })])
    renderHistory()
    expect(
      await screen.findByText('No results yet. Finish a test to see your progress here.')
    ).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: /chart/i })).not.toBeInTheDocument()
  })

  it('draws one line per section and shows stats', async () => {
    list.mockResolvedValue(threeSections)
    get.mockResolvedValue(null)
    const { container } = render(
      <MemoryRouter>
        <ToastProvider>
          <History />
        </ToastProvider>
      </MemoryRouter>
    )
    await screen.findByRole('group', { name: /band chart/i })
    expect(lines(container).sort()).toEqual(['listening', 'reading', 'writing'])
    expect(container.querySelectorAll('circle[data-series]')).toHaveLength(6)
    const stats = screen.getByRole('list', { name: 'Summary' })
    expect(within(stats).getByText('Best 8')).toBeInTheDocument()
  })

  it('filters the chart and the list by section', async () => {
    list.mockResolvedValue(threeSections)
    get.mockResolvedValue(null)
    const { container } = render(
      <MemoryRouter>
        <ToastProvider>
          <History />
        </ToastProvider>
      </MemoryRouter>
    )
    await screen.findByRole('group', { name: /band chart/i })
    fireEvent.click(screen.getByRole('radio', { name: 'Listening' }))
    expect(lines(container)).toEqual(['listening'])
    expect(screen.queryByText('Write test')).not.toBeInTheDocument()
    expect(screen.getAllByText('Listen test').length).toBeGreaterThan(0)
  })

  it('draws a single point as a dot without a line', async () => {
    list.mockResolvedValue([summary({ id: 'only' })])
    const { container } = render(
      <MemoryRouter>
        <ToastProvider>
          <History />
        </ToastProvider>
      </MemoryRouter>
    )
    await screen.findByRole('group', { name: /band chart/i })
    expect(container.querySelectorAll('circle[data-series="reading"]')).toHaveLength(1)
    expect(lines(container)).toEqual([])
  })

  it('gives each dot a label and shows a tooltip on focus', async () => {
    list.mockResolvedValue([summary({ id: 'only', result: { raw: 28, total: 40, band: 6.5 } })])
    renderHistory()
    const dot = await screen.findByLabelText('Reading · 1 Mar · Band 6.5')
    expect(dot).toHaveAttribute('tabindex', '0')
    fireEvent.focus(dot)
    expect(screen.getByRole('tooltip')).toHaveTextContent('Reading · 1 Mar · Band 6.5')
    fireEvent.blur(dot)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('shows the same data as a table', async () => {
    list.mockResolvedValue(threeSections)
    get.mockResolvedValue(null)
    const { container } = render(
      <MemoryRouter>
        <ToastProvider>
          <History />
        </ToastProvider>
      </MemoryRouter>
    )
    await screen.findByRole('group', { name: /band chart/i })
    fireEvent.click(screen.getByRole('switch', { name: 'Show as table' }))
    const table = screen.getByRole('table', { name: 'Band history' })
    expect(within(table).getAllByRole('row')).toHaveLength(7)
    expect(within(table).getByText('6.5')).toBeInTheDocument()
    expect(container.querySelector('svg')).toBeNull()
  })

  it('says so when attempts have no band to chart', async () => {
    list.mockResolvedValue([
      summary({ id: 'p', mode: 'practice', result: { raw: 9, total: 13, band: null } })
    ])
    const { container } = render(
      <MemoryRouter>
        <ToastProvider>
          <History />
        </ToastProvider>
      </MemoryRouter>
    )
    expect(await screen.findByText('9 / 13')).toBeInTheDocument()
    expect(screen.getByText(/Practice attempts have no band/)).toBeInTheDocument()
    expect(container.querySelector('svg')).toBeNull()
  })

  it('lists newest first and links each row to its results', async () => {
    list.mockResolvedValue([
      summary({ id: 'old', testTitle: 'Old test', updatedAt: '2026-01-01T00:00:00Z' }),
      summary({ id: 'new', testTitle: 'New test', updatedAt: '2026-02-01T00:00:00Z' })
    ])
    renderHistory()
    await screen.findByText('New test')
    const rows = screen
      .getAllByRole('link')
      .map((l) => l.getAttribute('href'))
      .filter((h) => h?.startsWith('/results/'))
    expect(rows).toEqual(['/results/new', '/results/old'])
  })

  it('collapses full exam attempts into one row', async () => {
    const id = 'fx-1'
    list.mockResolvedValue([
      summary({
        id: 'fl',
        section: 'listening',
        fullExamId: id,
        updatedAt: '2026-03-01T10:00:00Z'
      }),
      summary({ id: 'fr', section: 'reading', fullExamId: id, updatedAt: '2026-03-01T11:00:00Z' }),
      summary({
        id: 'fw',
        section: 'writing',
        fullExamId: id,
        updatedAt: '2026-03-01T12:00:00Z',
        result: { raw: 0, total: 0, band: null },
        grades: { 1: grade, 2: grade }
      })
    ])
    get.mockResolvedValue(null)
    renderHistory()
    const link = await screen.findByRole('link', { name: /Full exam · Sample/ })
    expect(link).toHaveAttribute('href', '/full/fx-1/results')
    expect(screen.queryByRole('link', { name: /^Sample/ })).not.toBeInTheDocument()
    expect(
      screen.getAllByRole('link').filter((l) => l.getAttribute('href')?.startsWith('/results/'))
    ).toHaveLength(0)
  })

  it('keeps a pending full exam out of the history', async () => {
    list.mockResolvedValue([
      summary({ id: 'fl', section: 'listening', fullExamId: 'fx-2' }),
      summary({ id: 'fr', section: 'reading', fullExamId: 'fx-2', result: null })
    ])
    renderHistory()
    expect(
      await screen.findByText('No results yet. Finish a test to see your progress here.')
    ).toBeInTheDocument()
  })

  it('lists recent wrong answers and skips tests that are gone', async () => {
    const session = {
      section: 'reading',
      mode: 'exam',
      partIds: ['p1'],
      status: 'submitted',
      timeLimitMs: null,
      remainingMs: null,
      responses: { 1: 'TRUE', 2: 'TRUE' },
      flagged: [],
      checkedPartIds: [],
      currentPartIndex: 0,
      currentQuestion: 1,
      annotations: [],
      audio: null
    }
    list.mockResolvedValue([
      summary({ id: 'here', updatedAt: '2026-03-02T00:00:00Z' }),
      summary({
        id: 'gone',
        testId: 'deleted',
        testTitle: 'Deleted',
        updatedAt: '2026-03-01T00:00:00Z'
      })
    ])
    get.mockImplementation((id: string) =>
      Promise.resolve({
        ...summary({ id, testId: id === 'here' ? 'sample' : 'deleted' }),
        session
      } as unknown as Attempt)
    )
    getTest.mockImplementation((id: string) =>
      id === 'sample' ? Promise.resolve(sampleTest) : Promise.reject(new Error('missing'))
    )
    renderHistory()
    const heading = await screen.findByRole('heading', { name: 'Review mistakes' })
    const card = heading.closest('section') as HTMLElement
    await waitFor(() => expect(within(card).getAllByRole('link')).toHaveLength(1))
    const item = within(card).getByRole('link')
    expect(item).toHaveAttribute('href', '/results/here')
    expect(item).toHaveTextContent('Q2')
    expect(item).toHaveTextContent('TRUE')
    expect(item).toHaveTextContent('FALSE')
    expect(item).toHaveTextContent('Sample')
  })

  it('does not list unanswered questions as mistakes', async () => {
    const session = {
      section: 'reading',
      mode: 'exam',
      partIds: ['p1'],
      status: 'submitted',
      timeLimitMs: null,
      remainingMs: null,
      responses: { 1: 'TRUE' },
      flagged: [],
      checkedPartIds: [],
      currentPartIndex: 0,
      currentQuestion: 1,
      annotations: [],
      audio: null
    }
    list.mockResolvedValue([summary({ id: 'here', updatedAt: '2026-03-02T00:00:00Z' })])
    get.mockResolvedValue({
      ...summary({ id: 'here', testId: 'sample' }),
      session
    } as unknown as Attempt)
    getTest.mockResolvedValue(sampleTest)
    renderHistory()
    await waitFor(() => expect(getTest).toHaveBeenCalled())
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByRole('link', { name: /Q2/ })).not.toBeInTheDocument()
  })
})
