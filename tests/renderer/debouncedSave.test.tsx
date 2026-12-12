import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useDebouncedSave } from '../../src/renderer/exam/audio/useDebouncedSave'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

it('saves the last value after the delay', () => {
  const save = vi.fn()
  const { result } = renderHook(() => useDebouncedSave(save))
  result.current(0.2)
  result.current(0.4)
  vi.advanceTimersByTime(299)
  expect(save).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(save).toHaveBeenCalledExactlyOnceWith(0.4)
})

it('flushes a pending value on unmount', () => {
  const save = vi.fn()
  const { result, unmount } = renderHook(() => useDebouncedSave(save))
  result.current(0.6)
  unmount()
  expect(save).toHaveBeenCalledExactlyOnceWith(0.6)
  vi.advanceTimersByTime(500)
  expect(save).toHaveBeenCalledTimes(1)
})
