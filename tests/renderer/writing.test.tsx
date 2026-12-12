// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ExamScreen } from '../../src/renderer/exam/ExamScreen'
import type { Attempt } from '../../src/shared/attempts'
import type { Test } from '../../src/shared/content/schema'
import { createSession, type SessionState } from '../../src/shared/exam/session'
import { DEFAULT_SETTINGS } from '../../src/shared/settings'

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

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.clearAllMocks()
})

const test: Test = {
  formatVersion: 1,
  id: 't',
  title: 'Writing fixture',
  kind: 'academic',
  writing: {
    tasks: [
      {
        id: 'w1',
        number: 1,
        title: 'Task 1',
        minWords: 150,
        prompt: [
          { id: 'a', type: 'paragraph', text: 'The chart shows museum visitors.' },
          { id: 'b', type: 'image', src: 'images/chart.png', alt: 'Bar chart of visitors' }
        ]
      },
      {
        id: 'w2',
        number: 2,
        title: 'Task 2',
        minWords: 250,
        prompt: [{ id: 'c', type: 'paragraph', text: 'Some people prefer to work from home.' }]
      }
    ]
  }
}

function session(mode: 'practice' | 'exam', patch: Partial<SessionState> = {}): SessionState {
  return { ...createSession(test, { section: 'writing', mode }), status: 'running', ...patch }
}

function renderAttempt(state: SessionState): void {
  getTest.mockResolvedValue(test)
  getAttempt.mockResolvedValue({
    id: 'att-1',
    testId: 't',
    testTitle: test.title,
    section: 'writing',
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

// Loaded attempts come back paused; Continue starts the clock.
async function open(state: SessionState): Promise<HTMLTextAreaElement> {
  renderAttempt(state)
  fireEvent.click(await screen.findByRole('button', { name: 'Continue' }))
  return (await screen.findByRole('textbox')) as HTMLTextAreaElement
}

function type(box: HTMLElement, value: string): void {
  fireEvent.change(box, { target: { value } })
}

function paste(box: HTMLElement, text: string): boolean {
  return fireEvent.paste(box, { clipboardData: { getData: () => text } })
}

describe('writing screen', () => {
  it('shows the prompt, the instruction and the editor', async () => {
    const box = await open(session('practice'))
    expect(screen.getByText('The chart shows museum visitors.')).toBeVisible()
    expect(screen.getByAltText('Bar chart of visitors')).toBeVisible()
    expect(
      screen.getByText('You should spend about 20 minutes on this task. Write at least 150 words.')
    ).toBeVisible()
    expect(box).toHaveAttribute('spellcheck', 'false')
    expect(box).toHaveAttribute('autocorrect', 'off')
    expect(box).toHaveAttribute('autocapitalize', 'off')
  })

  it('updates the word count while typing', async () => {
    const box = await open(session('practice'))
    expect(screen.getByText('Words: 0')).toBeVisible()
    type(box, 'It is a good day')
    expect(screen.getByText('Words: 5')).toBeVisible()
  })

  it('keeps both essays when switching between parts', async () => {
    const box = await open(session('practice'))
    type(box, 'first essay')
    fireEvent.click(screen.getByRole('button', { name: 'Part 2' }))
    expect(
      await screen.findByText(
        'You should spend about 40 minutes on this task. Write at least 250 words.'
      )
    ).toBeVisible()
    const second = screen.getByRole('textbox') as HTMLTextAreaElement
    expect(second.value).toBe('')
    type(second, 'second essay here')
    fireEvent.click(screen.getByRole('button', { name: 'Part 1' }))
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('first essay')
    fireEvent.click(screen.getByRole('button', { name: 'Part 2' }))
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('second essay here')
  })

  it('has no question numbers, review box or check button', async () => {
    await open(session('practice'))
    expect(screen.queryByRole('checkbox', { name: 'Review' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Question \d/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Check answers' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Finish' })).toBeVisible()
  })

  it('shows the writing rules on the ready screen', async () => {
    renderAttempt(session('exam', { status: 'ready' }))
    expect(await screen.findByText(/60 minutes · 2 tasks/)).toBeVisible()
  })
})

describe('paste rules', () => {
  it('blocks pasting outside text in the exam', async () => {
    const box = await open(session('exam'))
    expect(paste(box, 'from a website')).toBe(false)
  })

  it('allows pasting text copied from an essay in the exam', async () => {
    const box = await open(session('exam'))
    type(box, 'my own words')
    box.setSelectionRange(3, 7)
    fireEvent.copy(box)
    expect(paste(box, 'own ')).toBe(true)
    expect(paste(box, 'something else')).toBe(false)
  })

  it('remembers text cut from one task when pasting into the other', async () => {
    const box = await open(session('exam'))
    type(box, 'move this')
    box.setSelectionRange(0, 4)
    fireEvent.cut(box)
    fireEvent.click(screen.getByRole('button', { name: 'Part 2' }))
    const second = await screen.findByRole('textbox')
    expect(paste(second, 'move')).toBe(true)
  })

  it('blocks dropping outside text in the exam', async () => {
    const box = await open(session('exam'))
    expect(fireEvent.drop(box, { dataTransfer: { getData: () => 'dragged in' } })).toBe(false)
  })

  it('blocks dropped files in both modes', async () => {
    const box = await open(session('practice'))
    const data = { files: [new File(['x'], 'a.txt')], types: ['Files'], getData: () => '' }
    expect(fireEvent.drop(box, { dataTransfer: data })).toBe(false)
    cleanup()
    const exam = await open(session('exam'))
    expect(fireEvent.drop(exam, { dataTransfer: data })).toBe(false)
  })

  it('blocks a file dropped elsewhere on the exam screen', async () => {
    await open(session('exam'))
    const data = { files: [], types: ['Files'], getData: () => '' }
    expect(fireEvent.drop(screen.getByText('Words: 0'), { dataTransfer: data })).toBe(false)
  })

  it('allows pasting multi-line own text when the clipboard uses CRLF', async () => {
    const box = await open(session('exam'))
    type(box, 'one\ntwo')
    box.setSelectionRange(0, 7)
    fireEvent.copy(box)
    expect(paste(box, 'one\r\ntwo')).toBe(true)
  })

  it('keeps whitespace-only text as typed and limits the editor length', async () => {
    const box = await open(session('practice'))
    expect(box).toHaveAttribute('maxlength', '10000')
    type(box, '   ')
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('   ')
  })

  it('allows any paste in practice and cuts it to 10000 characters', async () => {
    const box = await open(session('practice'))
    expect(paste(box, 'from a website')).toBe(true)
    type(box, 'a'.repeat(50_000))
    await waitFor(() =>
      expect((screen.getByRole('textbox') as HTMLTextAreaElement).value.length).toBe(10_000)
    )
  })
})

describe('submitting', () => {
  it('submits an exam at time up with the essay saved', async () => {
    const box = await open(session('exam', { remainingMs: 600 }))
    type(box, 'a short essay')
    await waitFor(() => {
      const last = save.mock.calls[save.mock.calls.length - 1]?.[0] as Attempt | undefined
      expect(last?.session.status).toBe('submitted')
      expect(last?.session.responses[1]).toBe('a short essay')
    })
  })

  it('finishes a practice after confirming', async () => {
    const box = await open(session('practice'))
    type(box, 'practice text')
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    await screen.findByText('Finish this practice?')
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Finish' }))
    await waitFor(() => {
      const last = save.mock.calls[save.mock.calls.length - 1]?.[0] as Attempt | undefined
      expect(last?.session.status).toBe('submitted')
    })
  })
})
