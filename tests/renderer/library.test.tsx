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

function renderLibrary(url = '/library'): void {
  render(
    <MemoryRouter initialEntries={[url]}>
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

  it('shows only tests that have the chosen section', async () => {
    const make = (id: string, sections: string[]): InstalledTest => ({
      id,
      title: `Test ${id}`,
      kind: 'academic',
      version: 1,
      sections,
      valid: true,
      errors: [],
      examEligible: false
    })
    listInstalled.mockResolvedValue([
      make('r', ['reading']),
      make('l', ['listening']),
      make('both', ['reading', 'listening'])
    ])
    renderLibrary('/library?section=listening')
    expect(await screen.findByRole('link', { name: /Test l/ })).toHaveAttribute(
      'href',
      '/tests/l?section=listening'
    )
    expect(screen.getByRole('link', { name: /Test both/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Test r\b/ })).toBeNull()
  })

  it('filters by the writing section', async () => {
    const make = (id: string, sections: InstalledTest['sections']): InstalledTest => ({
      id,
      title: `Test ${id}`,
      kind: 'academic',
      version: 1,
      sections,
      valid: true,
      errors: [],
      examEligible: false
    })
    listInstalled.mockResolvedValue([make('r', ['reading']), make('w', ['reading', 'writing'])])
    renderLibrary('/library?section=writing')
    expect(await screen.findByRole('link', { name: /Test w/ })).toHaveAttribute(
      'href',
      '/tests/w?section=writing'
    )
    expect(screen.queryByRole('link', { name: /Test r\b/ })).toBeNull()
  })

  it('shows every test without a section filter', async () => {
    listInstalled.mockResolvedValue([
      {
        id: 'l',
        title: 'Only listening',
        kind: 'academic',
        version: 1,
        sections: ['listening'],
        valid: true,
        errors: [],
        examEligible: false
      }
    ])
    renderLibrary()
    expect(await screen.findByRole('link', { name: /Only listening/ })).toBeInTheDocument()
  })

  it('picks a book first when tests come from several books', async () => {
    const make = (id: string, title: string): InstalledTest => ({
      id,
      title,
      kind: 'academic',
      version: 1,
      sections: ['reading', 'listening'],
      valid: true,
      errors: [],
      examEligible: false
    })
    listInstalled.mockResolvedValue([
      make('b20-1', 'Bandwise 20 – Test 1'),
      make('b21-1', 'Bandwise 21 – Test 1'),
      make('b21-2', 'Bandwise 21 – Test 2')
    ])
    renderLibrary('/library?section=reading')
    const book = await screen.findByRole('link', { name: /Bandwise 21.*2 tests/ })
    expect(book).toHaveAttribute('href', '/library?section=reading&book=Bandwise+21')
    expect(screen.queryByRole('link', { name: /Test 1/ })).toBeNull()

    cleanup()
    renderLibrary('/library?section=reading&book=Bandwise+21')
    expect(await screen.findByRole('heading', { name: 'Bandwise 21' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Test 2/ })).toHaveAttribute(
      'href',
      '/tests/b21-2?section=reading'
    )
    expect(screen.queryByText('Bandwise 20 – Test 1')).toBeNull()
    expect(screen.getByRole('link', { name: '← All books' })).toHaveAttribute(
      'href',
      '/library?section=reading'
    )
  })
})
