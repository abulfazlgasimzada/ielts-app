import { useEffect, useRef } from 'react'

/** Keeps Tab inside the element, focuses it on mount and gives focus back on unmount. */
export function useFocusTrap<T extends HTMLElement>(
  onEscape?: () => void
): React.RefObject<T | null> {
  const container = useRef<T>(null)
  const onEscapeRef = useRef(onEscape)

  useEffect(() => {
    onEscapeRef.current = onEscape
  })

  useEffect(() => {
    const opener = document.activeElement
    const root = container.current
    if (root && !root.contains(document.activeElement)) {
      root.querySelector<HTMLElement>('button, input')?.focus()
    }

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape' && onEscapeRef.current) {
        onEscapeRef.current()
        return
      }
      if (event.key !== 'Tab' || !root) return
      const items = root.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled])'
      )
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (!root.contains(active) || (event.shiftKey && active === first)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [])

  return container
}
