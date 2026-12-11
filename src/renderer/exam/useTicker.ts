import { useEffect, useRef } from 'react'

const TICK_MS = 250

export function useTicker(running: boolean, onTick: (deltaMs: number) => void): void {
  const onTickRef = useRef(onTick)

  useEffect(() => {
    onTickRef.current = onTick
  })

  useEffect(() => {
    if (!running) return
    let last = performance.now()
    const id = setInterval(() => {
      const now = performance.now()
      onTickRef.current(now - last)
      last = now
    }, TICK_MS)
    return () => clearInterval(id)
  }, [running])
}
