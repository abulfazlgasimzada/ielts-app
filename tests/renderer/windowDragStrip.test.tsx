// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { WindowDragStrip } from '../../src/renderer/Shell'

afterEach(() => {
  cleanup()
  delete document.documentElement.dataset.platform
})

describe('WindowDragStrip', () => {
  it('renders on Windows', () => {
    document.documentElement.dataset.platform = 'win32'
    render(<WindowDragStrip />)
    expect(screen.getByTestId('window-drag-strip')).toBeInTheDocument()
  })

  it.each(['darwin', 'linux'])('renders nothing on %s', (platform) => {
    document.documentElement.dataset.platform = platform
    render(<WindowDragStrip />)
    expect(screen.queryByTestId('window-drag-strip')).not.toBeInTheDocument()
  })
})
