import { memo, useRef, useState } from 'react'
import styles from './shell.module.css'

const MIN_PERCENT = 30
const MAX_PERCENT = 70
const KEY_STEP = 2

type Props = {
  left: React.ReactNode
  right: React.ReactNode
  leftLabel?: string
  rightLabel?: string
}

function clamp(percent: number): number {
  return Math.min(MAX_PERCENT, Math.max(MIN_PERCENT, percent))
}

function SplitPaneView({
  left,
  right,
  leftLabel = 'Reading passage',
  rightLabel = 'Questions'
}: Props): React.JSX.Element {
  const [percent, setPercent] = useState(50)
  const container = useRef<HTMLDivElement>(null)

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>): void {
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>): void {
    if (!event.currentTarget.hasPointerCapture(event.pointerId) || !container.current) return
    const box = container.current.getBoundingClientRect()
    if (box.width === 0) return
    setPercent(clamp(((event.clientX - box.left) / box.width) * 100))
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'ArrowLeft') setPercent((p) => clamp(p - KEY_STEP))
    else if (event.key === 'ArrowRight') setPercent((p) => clamp(p + KEY_STEP))
    else return
    event.preventDefault()
  }

  return (
    <div
      ref={container}
      className={styles.split}
      style={{ gridTemplateColumns: `${percent}fr 8px ${100 - percent}fr` }}
    >
      <section className={styles.pane} aria-label={leftLabel} tabIndex={0}>
        {left}
      </section>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize passage and questions"
        aria-valuemin={MIN_PERCENT}
        aria-valuemax={MAX_PERCENT}
        aria-valuenow={Math.round(percent)}
        tabIndex={0}
        className={styles.divider}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onKeyDown={onKeyDown}
      />
      <section className={styles.pane} aria-label={rightLabel} tabIndex={0}>
        {right}
      </section>
    </div>
  )
}

export const SplitPane = memo(SplitPaneView)
