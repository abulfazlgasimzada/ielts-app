// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ToastProvider } from '../../src/renderer/components/Toast'
import { Library } from '../../src/renderer/screens/Library/Library'
import type { InstalledTest } from '../../src/shared/content/installed'
import type { UpdateItem } from '../../src/shared/ipc'

const listInstalled = vi.fn()
const checkUpdates = vi.fn()
const install = vi.fn()

vi.mock('../../src/renderer/api', () => ({
  api: {
    content: {
      listInstalled: () => listInstalled(),
      checkUpdates: () => checkUpdates(),
      install: (ids: string[]) => install(ids),
      importFolder: vi.fn(),
      onProgress: () => () => {}
    }
  }
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

function renderLibrary(): void {
  render(
    <MemoryRouter>
      <ToastProvider>
        <Library />
      </ToastProvider>
    </MemoryRouter>
  )
}

function entry(id: string, status: UpdateItem['status']): UpdateItem {
  return {
    status,
    entry: {
      id,
      title: `Test ${id}`,
      kind: 'academic',
      sections: ['reading'],
      version: 1,
      files: []
    }
  }
}

describe('Library', () => {
  it('shows the error text of an invalid test', async () => {
    const broken: InstalledTest = {
      id: 'broken',
      title: 'Broken test',
      kind: 'general',
      version: 1,
      sections: ['reading'],
      valid: false,
      errors: ['reading.passages.0: missing answer key'],
      examEligible: false
    }
    listInstalled.mockResolvedValue([broken])
    renderLibrary()
    expect(await screen.findByText('Invalid')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show errors' }))
    expect(screen.getByText('reading.passages.0: missing answer key')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Broken test/ })).toBeNull()
  })

  it('installs only the checked tests', async () => {
    listInstalled.mockResolvedValue([])
    checkUpdates.mockResolvedValue([entry('a', 'new'), entry('b', 'update')])
    install.mockResolvedValue({ installed: ['a'], failed: [] })
    renderLibrary()
    fireEvent.click(await screen.findByRole('button', { name: 'Check for updates' }))
    const second = await screen.findByRole('checkbox', { name: /Test b/ })
    fireEvent.click(second)
    fireEvent.click(screen.getByRole('button', { name: 'Download' }))
    await waitFor(() => expect(install).toHaveBeenCalledWith(['a']))
  })
})
