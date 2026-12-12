import { useEffect, useRef } from 'react'

// Returns a function that calls save with the latest value after `delay` ms of quiet.
// A pending value is saved right away when the component unmounts.
export function useDebouncedSave<T>(save: (value: T) => void, delay = 300): (value: T) => void {
  const saveRef = useRef(save)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pending = useRef<{ value: T } | null>(null)

  useEffect(() => {
    saveRef.current = save
  })
  useEffect(
    () => () => {
      clearTimeout(timer.current)
      if (pending.current) saveRef.current(pending.current.value)
      pending.current = null
    },
    []
  )

  return (value) => {
    pending.current = { value }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      pending.current = null
      saveRef.current(value)
    }, delay)
  }
}
