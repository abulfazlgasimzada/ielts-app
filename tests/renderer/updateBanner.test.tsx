// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ToastProvider } from '../../src/renderer/components/Toast'
import { Home } from '../../src/renderer/screens/Home/Home'

const latestRelease = vi.fn()
const openExternal = vi.fn()
const URL = 'https://github.com/wdest/ielts-app/releases/tag/v1.1.0'

vi.mock('../../src/renderer/api', () => ({
  api: {
    attempts: { inProgress: () => Promise.resolve(null), list: () => Promise.resolve([]) },
    app: {
      latestRelease: () => latestRelease(),
      openExternal: (url: string) => openExternal(url)
    }
  }
}))

function renderHome(): void {
  render(
    <MemoryRouter>
      <ToastProvider>
        <Home />
      </ToastProvider>
    </MemoryRouter>
  )
}

beforeEach(() => {
  localStorage.clear()
  openExternal.mockResolvedValue(undefined)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('update banner', () => {
  it('shows a new version and opens the download page', async () => {
    latestRelease.mockResolvedValue({ version: '1.1.0', url: URL })
    renderHome()
    expect(await screen.findByText('Version 1.1.0 is available.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Download' }))
    expect(openExternal).toHaveBeenCalledWith(URL)
  })

  it('hides after dismiss and stays hidden for that version', async () => {
    latestRelease.mockResolvedValue({ version: '1.1.0', url: URL })
    renderHome()
    await screen.findByText('Version 1.1.0 is available.')
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(screen.queryByText('Version 1.1.0 is available.')).not.toBeInTheDocument()
    cleanup()
    renderHome()
    await waitFor(() => expect(latestRelease).toHaveBeenCalledTimes(2))
    expect(screen.queryByText('Version 1.1.0 is available.')).not.toBeInTheDocument()
  })

  it('shows nothing when there is no newer release', async () => {
    latestRelease.mockResolvedValue(null)
    renderHome()
    await waitFor(() => expect(latestRelease).toHaveBeenCalled())
    expect(screen.queryByText(/is available/)).not.toBeInTheDocument()
  })
})
