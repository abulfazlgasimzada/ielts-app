// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ToastProvider } from '../../src/renderer/components/Toast'
import { Results } from '../../src/renderer/screens/Results/Results'
import type { Attempt } from '../../src/shared/attempts'
import type { Test } from '../../src/shared/content/schema'
import type { WritingGrade } from '../../src/shared/writing'

const getAttempt = vi.fn()
const getTest = vi.fn()
const grade = vi.fn()

vi.mock('../../src/renderer/api', () => ({
  api: {
    content: { getTest: () => getTest() },
    attempts: { get: () => getAttempt() },
    gemini: { grade: (id: string, task: 1 | 2) => grade(id, task) }
  }
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const words = (n: number): string => Array.from({ length: n }, (_, i) => `word${i}`).join(' ')

const test = {
  formatVersion: 1,
  id: 'w',
  title: 'Writing sample',
  kind: 'academic',
  writing: {
    tasks: [
      {
        id: 't1',
        number: 1,
        title: 'Task 1',
        minWords: 150,
        prompt: [{ id: 'b1', type: 'paragraph', text: 'Describe the chart.' }],
        sampleAnswer: [{ id: 's1', type: 'paragraph', text: 'A model description.' }]
      },
      {
        id: 't2',
        number: 2,
        title: 'Task 2',
        minWords: 250,
        prompt: [{ id: 'b2', type: 'paragraph', text: 'Discuss both views.' }]
      }
    ]
  }
} as unknown as Test

function makeGrade(band: number): WritingGrade {
  const c = { band, comment: `Comment at ${band}` }
  return {
    model: 'gemini-test',
    gradedAt: '2026-01-01T00:00:00Z',
    wordCount: 200,
    taskResponse: c,
    coherence: c,
    lexical: c,
    grammar: c,
    strengths: ['Clear structure'],
    improvements: ['Vary sentences']
  }
}

function makeAttempt(grades: Attempt['grades'] = {}, essay1 = words(200)): Attempt {
  return {
    id: 'a1',
    testId: 'w',
    testTitle: 'Writing sample',
    section: 'writing',
    mode: 'practice',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    session: {
      section: 'writing',
      mode: 'practice',
      partIds: ['t1', 't2'],
      status: 'submitted',
      timeLimitMs: null,
      remainingMs: null,
      responses: { 1: essay1, 2: words(300) },
      flagged: [],
      checkedPartIds: [],
      currentPartIndex: 0,
      currentQuestion: 1,
      annotations: [],
      audio: null
    },
    result: { raw: 0, total: 0, band: null },
    grades
  } as unknown as Attempt
}

function renderResults(attempt: Attempt): { unmount: () => void } {
  getAttempt.mockResolvedValue(attempt)
  getTest.mockResolvedValue(test)
  return render(
    <MemoryRouter initialEntries={['/results/a1']}>
      <ToastProvider>
        <Routes>
          <Route path="results/:attemptId" element={<Results />} />
          <Route path="settings" element={<p>settings screen</p>} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>
  )
}

describe('Writing results', () => {
  it('shows a grade button for an ungraded task and the word count', async () => {
    renderResults(makeAttempt({}, words(100)))
    const buttons = await screen.findAllByRole('button', { name: 'Grade with Gemini' })
    expect(buttons).toHaveLength(2)
    expect(screen.getByText('100 words')).toBeInTheDocument()
    expect(screen.getByText('Under the 150-word minimum')).toBeInTheDocument()
    expect(screen.getByText('Grade both tasks to see your Writing band')).toBeInTheDocument()
  })

  it('does not warn when the answer is long enough', async () => {
    renderResults(makeAttempt({}, words(160)))
    await screen.findAllByRole('button', { name: 'Grade with Gemini' })
    expect(screen.queryByText('Under the 150-word minimum')).not.toBeInTheDocument()
  })

  it('renders four criteria and the task band after a successful grade', async () => {
    grade.mockResolvedValue({ ok: true, grade: makeGrade(6.5) })
    renderResults(makeAttempt())
    const [first] = await screen.findAllByRole('button', { name: 'Grade with Gemini' })
    fireEvent.click(first)
    expect(await screen.findByText('Task response')).toBeInTheDocument()
    expect(screen.getByText('Coherence and cohesion')).toBeInTheDocument()
    expect(screen.getByText('Lexical resource')).toBeInTheDocument()
    expect(screen.getByText('Grammatical range and accuracy')).toBeInTheDocument()
    expect(screen.getByText('Task band 6.5')).toBeInTheDocument()
    expect(screen.getByText('Clear structure')).toBeInTheDocument()
    expect(screen.getByText('Graded by gemini-test')).toBeInTheDocument()
    expect(grade).toHaveBeenCalledWith('a1', 1)
  })

  it('shows the message and a retry button on quota', async () => {
    grade.mockResolvedValue({ ok: false, error: 'quota' })
    renderResults(makeAttempt())
    const [first] = await screen.findAllByRole('button', { name: 'Grade with Gemini' })
    fireEvent.click(first)
    expect(
      await screen.findByText(
        "Gemini's free limit is used up for now. Wait a minute and try again, or try again tomorrow."
      )
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled()
  })

  it('links to Settings when there is no key', async () => {
    grade.mockResolvedValue({ ok: false, error: 'no-key' })
    renderResults(makeAttempt())
    const [first] = await screen.findAllByRole('button', { name: 'Grade with Gemini' })
    fireEvent.click(first)
    fireEvent.click(await screen.findByRole('link', { name: 'Add a Gemini key in Settings' }))
    expect(await screen.findByText('settings screen')).toBeInTheDocument()
  })

  it('sends one request on a double click and disables the button', async () => {
    grade.mockReturnValue(new Promise(() => {}))
    renderResults(makeAttempt())
    const [first] = await screen.findAllByRole('button', { name: 'Grade with Gemini' })
    fireEvent.click(first)
    fireEvent.click(first)
    expect(grade).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('Grading… this can take up to a minute')).toBeInTheDocument()
    expect(first).toBeDisabled()
  })

  it('does not throw when unmounted while grading', async () => {
    let finish: (v: unknown) => void = () => {}
    grade.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const view = renderResults(makeAttempt())
    const [first] = await screen.findAllByRole('button', { name: 'Grade with Gemini' })
    fireEvent.click(first)
    view.unmount()
    finish({ ok: true, grade: makeGrade(6) })
    await Promise.resolve()
    expect(grade).toHaveBeenCalledTimes(1)
  })

  it('shows saved grades and the Writing band only when both tasks are graded', async () => {
    renderResults(makeAttempt({ '1': makeGrade(6), '2': makeGrade(7) }))
    expect(await screen.findByText('Writing band 6.5')).toBeInTheDocument()
    expect(screen.queryByText('Grade both tasks to see your Writing band')).not.toBeInTheDocument()
  })

  it('hides the Writing band when only one task is graded', async () => {
    renderResults(makeAttempt({ '1': makeGrade(6) }))
    expect(await screen.findByText('Grade both tasks to see your Writing band')).toBeInTheDocument()
    expect(screen.queryByText(/Writing band \d/)).not.toBeInTheDocument()
  })

  it('keeps the sample answer behind a toggle', async () => {
    renderResults(makeAttempt())
    const toggle = await screen.findByRole('button', { name: 'Show sample answer' })
    expect(screen.queryByText('A model description.')).not.toBeInTheDocument()
    fireEvent.click(toggle)
    await waitFor(() => expect(screen.getByText('A model description.')).toBeInTheDocument())
  })
})
