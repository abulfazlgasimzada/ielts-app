// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Segmented } from '../../src/renderer/components/Segmented'
import { Card } from '../../src/renderer/components/Card'
import { ToastProvider } from '../../src/renderer/components/Toast'
import { Home } from '../../src/renderer/screens/Home/Home'
import type { Attempt } from '../../src/shared/attempts'

const inProgress = vi.fn()
const list = vi.fn()

vi.mock('../../src/renderer/api', () => ({
  api: {
    attempts: { inProgress: () => inProgress(), list: () => list() },
    app: { latestRelease: () => Promise.resolve(null), onUpdateAvailable: () => () => {} }
  }
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('Segmented', () => {
  it('calls onChange with the clicked value', async () => {
    const onChange = vi.fn()
    render(
      <Segmented
        value="practice"
        options={[
          { value: 'practice', label: 'Practice' },
          { value: 'exam', label: 'Exam' }
        ]}
        onChange={onChange}
      />
    )
    fireEvent.click(screen.getByRole('radio', { name: 'Exam' }))
    expect(onChange).toHaveBeenCalledWith('exam')
  })
})

describe('Card', () => {
  it('is not a link when disabled', () => {
    render(
      <MemoryRouter>
        <Card to="/library" title="Listening" hint="x" badge="Coming soon" disabled />
      </MemoryRouter>
    )
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByText('Coming soon')).toBeInTheDocument()
  })
})

describe('Home', () => {
  it('shows the resume banner when an attempt is in progress', async () => {
    inProgress.mockResolvedValue({ id: 'a1', testTitle: 'Sample test' } as Attempt)
    list.mockResolvedValue([])
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    )
    expect(await screen.findByText('You have an unfinished test')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument()
    expect(screen.queryByText('Recent results')).toBeNull()
  })

  it('lists only the three newest finished attempts', async () => {
    inProgress.mockResolvedValue(null)
    const make = (id: number, result: object | null): object => ({
      id: `a${id}`,
      testTitle: `Test ${id}`,
      mode: 'practice',
      updatedAt: `2026-01-0${id}T10:00:00Z`,
      result
    })
    list.mockResolvedValue([
      make(1, { raw: 5, total: 13, band: null }),
      make(2, { raw: 30, total: 40, band: 7 }),
      make(3, null),
      make(4, { raw: 8, total: 13, band: null }),
      make(5, { raw: 9, total: 13, band: null })
    ])
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    )
    await waitFor(() => expect(screen.getByText('Recent results')).toBeInTheDocument())
    expect(screen.getByText('Test 5')).toBeInTheDocument()
    expect(screen.getByText('Test 2')).toBeInTheDocument()
    expect(screen.queryByText('Test 1')).toBeNull()
    expect(screen.queryByText('Test 3')).toBeNull()
    expect(screen.getByText('Band 7')).toBeInTheDocument()
    expect(screen.queryByText('Continue')).toBeNull()
  })

  it('shows a toast when loading fails', async () => {
    inProgress.mockRejectedValue(new Error('boom'))
    list.mockRejectedValue(new Error('boom'))
    render(
      <MemoryRouter>
        <ToastProvider>
          <Home />
        </ToastProvider>
      </MemoryRouter>
    )
    expect((await screen.findAllByText('Could not load the data')).length).toBeGreaterThan(0)
  })
})
