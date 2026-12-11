const focusable = 'input, textarea, select, button'

/** Scrolls a question into view and focuses its input once the right pane has rendered it. */
export function revealQuestion(n: number): void {
  requestAnimationFrame(() => {
    const el = document.getElementById(`q-${n}`)
    if (!el) return
    el.scrollIntoView({ block: 'nearest' })
    const target = el.querySelector<HTMLElement>(focusable) ?? el
    target.focus({ preventScroll: true })
  })
}
