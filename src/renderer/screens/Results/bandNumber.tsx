import { animate, useMotionValue, useMotionValueEvent } from 'motion/react'
import { useEffect, useState } from 'react'
import { springs } from '../../motion/springs'
import { formatBand } from './formatBand'

export function BandNumber({
  band,
  className
}: {
  band: number
  className?: string
}): React.JSX.Element {
  const value = useMotionValue(0)
  const [shown, setShown] = useState(0)

  useMotionValueEvent(value, 'change', (latest) => setShown(Math.round(latest * 2) / 2))

  useEffect(() => {
    const controls = animate(value, band, springs.gentle)
    return () => controls.stop()
  }, [band, value])

  return (
    <span className={className} aria-label={formatBand(band)}>
      <span aria-hidden="true">{formatBand(shown)}</span>
    </span>
  )
}
