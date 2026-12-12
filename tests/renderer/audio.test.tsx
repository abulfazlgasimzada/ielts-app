import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAudio } from '../../src/renderer/exam/audio/useAudio'

class FakeAudio extends EventTarget {
  static last: FakeAudio
  src = ''
  currentTime = 0
  duration = 100
  volume = 1
  paused = true
  preload = ''
  constructor() {
    super()
    FakeAudio.last = this
  }
  play(): Promise<void> {
    this.paused = false
    return Promise.resolve()
  }
  pause(): void {
    this.paused = true
  }
  removeAttribute(): void {
    this.src = ''
  }
}

type Props = Parameters<typeof useAudio>[0]

function setup(
  over: Partial<Props> = {}
): ReturnType<typeof renderHook<unknown, Props>> & { props: Props } {
  const props: Props = {
    src: 'a.m4a',
    mode: 'practice',
    startAtMs: 0,
    playing: false,
    volume: 0.5,
    onProgress: vi.fn(),
    onEnded: vi.fn(),
    onError: vi.fn(),
    ...over
  }
  const view = renderHook((p: Props) => useAudio(p), { initialProps: props })
  return { ...view, props }
}

const fire = (name: string): void => act(() => void FakeAudio.last.dispatchEvent(new Event(name)))

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('Audio', FakeAudio)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('useAudio', () => {
  it('ignores seek and toggle in exam mode', () => {
    const { result } = setup({ mode: 'exam', playing: true })
    act(() => {
      result.current.seek(30000)
      result.current.toggle()
    })
    expect(FakeAudio.last.currentTime).toBe(0)
    expect(FakeAudio.last.paused).toBe(false)
  })

  it('clamps seek and ignores non-finite values in practice mode', () => {
    const { result } = setup()
    act(() => result.current.seek(500000))
    expect(FakeAudio.last.currentTime).toBe(100)
    act(() => result.current.seek(NaN))
    expect(FakeAudio.last.currentTime).toBe(100)
    act(() => result.current.seek(-5))
    expect(FakeAudio.last.currentTime).toBe(0)
  })

  it('reports progress at most once per second', () => {
    const { props } = setup()
    const tick = (s: number): void => {
      FakeAudio.last.currentTime = s
      fire('timeupdate')
    }
    tick(1)
    vi.advanceTimersByTime(300)
    tick(1.3)
    vi.advanceTimersByTime(800)
    tick(2.1)
    expect(props.onProgress).toHaveBeenCalledTimes(2)
    expect(props.onProgress).toHaveBeenLastCalledWith(2100)
  })

  it('calls onEnded and onError', () => {
    const { props } = setup()
    fire('ended')
    fire('error')
    expect(props.onEnded).toHaveBeenCalledTimes(1)
    expect(props.onError).toHaveBeenCalledTimes(1)
  })

  it('seeks when startAtMs changes', () => {
    const { rerender, props } = setup()
    rerender({ ...props, startAtMs: 42000 })
    expect(FakeAudio.last.currentTime).toBe(42)
  })

  it('applies the volume', () => {
    const { rerender, props } = setup()
    expect(FakeAudio.last.volume).toBe(0.5)
    rerender({ ...props, volume: 0.2 })
    expect(FakeAudio.last.volume).toBe(0.2)
  })
})
