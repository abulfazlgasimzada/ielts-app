import { useEffect, useRef } from 'react'

// Returns a function that calls save with the latest value after `delay` ms of quiet.
export function useDebouncedSave<T>(save: (value: T) => void, delay = 300): (value: T) => void {
  const saveRef = useRef(save)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    saveRef.current = save
  })
  useEffect(() => () => clearTimeout(timer.current), [])

  return (value) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => saveRef.current(value), delay)
  }
}
