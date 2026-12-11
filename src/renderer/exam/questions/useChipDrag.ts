import { useRef, useState } from 'react'

const DRAG_THRESHOLD_PX = 4

type Drag = { key: string; dx: number; dy: number }

type ChipDrag = {
  drag: Drag | null
  begin: (event: React.PointerEvent<HTMLElement>) => void
  move: (event: React.PointerEvent<HTMLElement>, key: string) => void
  end: (event: React.PointerEvent<HTMLElement>, key: string) => void
  consumeDragClick: () => boolean
}

/** Pointer-based dragging for option chips; HTML5 drag and drop is unreliable in Electron. */
export function useChipDrag(onDrop: (slot: number, key: string) => void): ChipDrag {
  const [drag, setDrag] = useState<Drag | null>(null)
  const start = useRef<{ x: number; y: number } | null>(null)
  const moved = useRef(false)

  function begin(event: React.PointerEvent<HTMLElement>): void {
    start.current = { x: event.clientX, y: event.clientY }
    moved.current = false
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  function move(event: React.PointerEvent<HTMLElement>, key: string): void {
    if (!start.current) return
    const dx = event.clientX - start.current.x
    const dy = event.clientY - start.current.y
    if (!moved.current && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
    moved.current = true
    setDrag({ key, dx, dy })
  }

  function end(event: React.PointerEvent<HTMLElement>, key: string): void {
    if (!start.current) return
    start.current = null
    setDrag(null)
    if (!moved.current) return
    const slot = document
      .elementsFromPoint(event.clientX, event.clientY)
      .map((el) => el.closest<HTMLElement>('[data-slot]'))
      .find((el) => el !== null)
    if (slot) onDrop(Number(slot.dataset.slot), key)
  }

  /** True once after a drag, so the click that follows the pointer release can be ignored. */
  function consumeDragClick(): boolean {
    const wasDrag = moved.current
    moved.current = false
    return wasDrag
  }

  return { drag, begin, move, end, consumeDragClick }
}
