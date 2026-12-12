// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { Splash } from '../../src/renderer/Splash'

function stubReducedMotion(reduce: boolean): void {
  window.matchMedia = ((query: string) => ({
    matches: reduce && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false
  })) as typeof window.matchMedia
}

afterEach(() => {
  cleanup()
  delete document.documentElement.dataset.splash
})

describe('Splash', () => {
  it('shows the name and tagline, then goes away once the data has loaded', async () => {
    stubReducedMotion(false)
    render(<Splash load={() => Promise.resolve()} minMs={30} maxMs={1000} />)
    expect(screen.getByTestId('splash')).toBeInTheDocument()
    expect(screen.getByText('Bandwise')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByTestId('splash')).not.toBeInTheDocument(), {
      timeout: 2000
    })
    expect(document.documentElement.dataset.splash).toBe('done')
  })

  it('waits for slow data but gives up at the maximum', async () => {
    stubReducedMotion(false)
    render(<Splash load={() => new Promise(() => {})} minMs={20} maxMs={150} />)
    await new Promise((r) => setTimeout(r, 80))
    expect(screen.getByTestId('splash')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByTestId('splash')).not.toBeInTheDocument(), {
      timeout: 2000
    })
  })

  it('with reduced motion skips the intro and leaves after a short fade', async () => {
    stubReducedMotion(true)
    const load = vi.fn(() => Promise.resolve())
    render(<Splash load={load} maxMs={1000} />)
    // Final state straight away: no sweep, wordmark already readable.
    expect(screen.getByText('Bandwise')).toHaveStyle({ opacity: '1' })
    await waitFor(() => expect(screen.queryByTestId('splash')).not.toBeInTheDocument(), {
      timeout: 1000
    })
    expect(load).toHaveBeenCalledTimes(1)
  })
})
