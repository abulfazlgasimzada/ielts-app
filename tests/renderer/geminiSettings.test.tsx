// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ToastProvider } from '../../src/renderer/components/Toast'
import { Settings } from '../../src/renderer/screens/Settings/Settings'
import { DEFAULT_SETTINGS } from '../../src/shared/settings'

const status = vi.fn()
const setKey = vi.fn()
const removeKey = vi.fn()
const models = vi.fn()
const settingsSet = vi.fn()

vi.mock('../../src/renderer/api', () => ({
  api: {
    settings: { get: () => Promise.resolve(DEFAULT_SETTINGS), set: (p: unknown) => settingsSet(p) },
    app: { version: () => Promise.resolve('1.0.0'), openExternal: () => Promise.resolve() },
    gemini: {
      status: () => status(),
      setKey: (k: string) => setKey(k),
      removeKey: () => removeKey(),
      models: () => models()
    }
  }
}))

beforeEach(() => {
  localStorage.clear()
  status.mockResolvedValue({ hasKey: false, model: '' })
  models.mockResolvedValue(['gemini-a', 'gemini-b'])
  removeKey.mockResolvedValue(undefined)
  settingsSet.mockResolvedValue(DEFAULT_SETTINGS)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

function renderSettings(): void {
  render(
    <MemoryRouter>
      <ToastProvider>
        <Settings />
      </ToastProvider>
    </MemoryRouter>
  )
}

async function typeKey(value: string): Promise<void> {
  const input = await screen.findByLabelText('Gemini API key')
  fireEvent.change(input, { target: { value } })
  fireEvent.click(screen.getByRole('button', { name: 'Save key' }))
}

describe('Gemini settings', () => {
  it('shows No key when nothing is saved', async () => {
    renderSettings()
    expect(await screen.findByText('No key')).toBeInTheDocument()
  })

  it('explains the first save once, then saves', async () => {
    setKey.mockResolvedValue({ ok: true })
    renderSettings()
    await typeKey('abc')
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(setKey).not.toHaveBeenCalled()
    status.mockResolvedValue({ hasKey: true, model: '' })
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save key' }))
    await waitFor(() => expect(setKey).toHaveBeenCalledWith('abc'))
    expect(await screen.findByText('Key saved')).toBeInTheDocument()

    await typeKey('def')
    await waitFor(() => expect(setKey).toHaveBeenCalledWith('def'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows the error and no Key saved for an invalid key', async () => {
    setKey.mockResolvedValue({ ok: false, error: 'invalid-key' })
    localStorage.setItem('gemini-explained', '1')
    renderSettings()
    await typeKey('bad')
    expect(
      await screen.findByText("Gemini didn't accept this key. Check it in Settings.")
    ).toBeInTheDocument()
    expect(screen.queryByText('Key saved')).not.toBeInTheDocument()
  })

  it('lists models with Automatic first and saves the choice', async () => {
    status.mockResolvedValue({ hasKey: true, model: '' })
    renderSettings()
    const select = await screen.findByLabelText('Model')
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3))
    expect(screen.getAllByRole('option')[0]).toHaveTextContent('Automatic')
    fireEvent.change(select, { target: { value: 'gemini-b' } })
    expect(settingsSet).toHaveBeenCalledWith({ geminiModel: 'gemini-b' })
  })

  it('removes the key', async () => {
    status.mockResolvedValue({ hasKey: true, model: '' })
    renderSettings()
    const remove = await screen.findByRole('button', { name: 'Remove key' })
    status.mockResolvedValue({ hasKey: false, model: '' })
    fireEvent.click(remove)
    await waitFor(() => expect(removeKey).toHaveBeenCalled())
    expect(await screen.findByText('No key')).toBeInTheDocument()
  })
})
