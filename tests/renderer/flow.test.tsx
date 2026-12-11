// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ToastProvider } from '../../src/renderer/components/Toast'
import { ExamScreen } from '../../src/renderer/exam/ExamScreen'
import { createSession } from '../../src/shared/exam/session'
import { DEFAULT_SETTINGS } from '../../src/shared/settings'
import type { Attempt } from '../../src/shared/attempts'
import type { Test } from '../../src/shared/content/schema'

const save = vi.fn().mockResolvedValue(undefined)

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
        blocks: [{ id: 'b1', type: 'paragraph', text: 'Some text.' }],
        groups: [
          {
            id: 'g1',
            type: 'tfng',
            instructions: 'Choose.',
            questions: [{ number: 1, statement: 'It rains.', answer: 'FALSE' }]
          }
        ]
      }
    ]
  }
} as unknown as Test

const attempt: Attempt = {
  id: 'a1',
  testId: 'sample',
  testTitle: 'Sample',
  section: 'reading',
  mode: 'practice',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  session: createSession(test, { section: 'reading', mode: 'practice', timerEnabled: false }),
  result: null
}

vi.mock('../../src/renderer/api', () => ({
  api: {
    content: { getTest: () => Promise.resolve(test), assetUrl: () => '' },
    attempts: { get: () => Promise.resolve(attempt), save: (a: unknown) => save(a) },
    settings: { get: () => Promise.resolve(DEFAULT_SETTINGS), set: () => Promise.resolve() }
  }
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('practice flow', () => {
  it('locks answers and reveals the expected one after checking', async () => {
    render(
      <MemoryRouter initialEntries={['/session/a1']}>
        <ToastProvider>
          <Routes>
            <Route path="session/:attemptId" element={<ExamScreen />} />
            <Route path="results/:attemptId" element={<p>results screen</p>} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Start test' }))
    fireEvent.click(await screen.findByRole('radio', { name: 'TRUE' }))
    fireEvent.click(screen.getByRole('button', { name: 'Check answers' }))

    expect(await screen.findByText('Correct answer: FALSE')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'FALSE' })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Finish' }))
    await waitFor(() => expect(screen.getByText('results screen')).toBeInTheDocument())
  })
})
