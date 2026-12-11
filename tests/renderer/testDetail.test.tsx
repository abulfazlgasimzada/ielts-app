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

function renderDetail(): void {
  render(
    <MemoryRouter initialEntries={['/tests/short']}>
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
