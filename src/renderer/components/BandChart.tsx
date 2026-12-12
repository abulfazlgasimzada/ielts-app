import { useEffect, useId, useRef, useState } from 'react'
import type { Section } from '../../shared/content/parts'
import type { BandPoint } from '../../shared/history'
import { formatDay } from './formatDay'
import { formatBand } from '../screens/Results/formatBand'
import { strings } from '../strings'
import { Toggle } from './Toggle'
import styles from './BandChart.module.css'

const t = strings.history

type Props = {
  series: Record<Section, BandPoint[]>
  sections: Section[]
}

const HEIGHT = 300
const MARGIN = { top: 14, right: 100, bottom: 30, left: 30 }
const DEFAULT_WIDTH = 640
// All end labels share one column right of the plot, so no dot or line can run through a label.
const LABEL_GAP = 15
const DAY = 24 * 60 * 60 * 1000

function tooltipText(section: Section, point: BandPoint): string {
  return `${strings.sections[section]} · ${formatDay(point.date)} · Band ${formatBand(point.band)}`
}

// Spreads labels that would sit on top of each other, keeping their order.
function nudge(wanted: number[], min: number, max: number): number[] {
  const order = wanted.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y)
  const placed = order.map((o) => o.y)
  for (let k = 1; k < placed.length; k++) {
    placed[k] = Math.max(placed[k], placed[k - 1] + LABEL_GAP)
  }
  const overflow = placed.length ? placed[placed.length - 1] - max : 0
  if (overflow > 0) {
    for (let k = 0; k < placed.length; k++) placed[k] -= overflow
    for (let k = placed.length - 2; k >= 0; k--) {
      placed[k] = Math.min(placed[k], placed[k + 1] - LABEL_GAP)
    }
  }
  const out: number[] = []
  order.forEach((o, k) => {
    out[o.i] = Math.max(min, placed[k])
  })
  return out
}

function useWidth(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(DEFAULT_WIDTH)
  useEffect(() => {
    const node = ref.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.round(entry.contentRect.width)
      if (next > 0) setWidth(next)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return [ref, width]
}

export function BandChart({ series, sections }: Props): React.JSX.Element {
  const [asTable, setAsTable] = useState(false)
  const [wrapRef, width] = useWidth()
  const [active, setActive] = useState<{ section: Section; point: BandPoint } | null>(null)
  const tableId = useId()

  const visible = sections.filter((s) => series[s].length > 0)
  const all = visible.flatMap((s) => series[s].map((p) => ({ section: s, point: p })))

  if (visible.length === 0) {
    return (
      <div className={styles.wrap} ref={wrapRef}>
        <p className={styles.empty}>{t.chartEmpty}</p>
      </div>
    )
  }

  const plot = (() => {
    const innerW = Math.max(120, width - MARGIN.left - MARGIN.right)
    const innerH = HEIGHT - MARGIN.top - MARGIN.bottom
    const times = all.map((a) => new Date(a.point.date).getTime())
    let lo = Math.min(...times)
    let hi = Math.max(...times)
    // A few days of air on both sides so end dots do not touch the axis.
    const pad = hi === lo ? 3 * DAY : Math.max((hi - lo) * 0.04, DAY / 2)
    lo -= pad
    hi += pad
    const x = (iso: string): number =>
      MARGIN.left + ((new Date(iso).getTime() - lo) / (hi - lo)) * innerW
    const y = (band: number): number => MARGIN.top + (1 - band / 9) * innerH
    const tickCount = Math.max(2, Math.min(5, Math.floor(innerW / 90)))
    const ticks: { x: number; label: string }[] = []
    for (let i = 0; i < tickCount; i++) {
      const time = lo + ((hi - lo) * i) / (tickCount - 1)
      const label = formatDay(new Date(time).toISOString())
      if (ticks.length && ticks[ticks.length - 1].label === label) continue
      ticks.push({ x: MARGIN.left + (innerW * i) / (tickCount - 1), label })
    }
    return { innerW, innerH, x, y, ticks }
  })()

  const labelY = nudge(
    visible.map((s) => plot.y(series[s][series[s].length - 1].band)),
    MARGIN.top + 4,
    HEIGHT - MARGIN.bottom
  )

  const rows = [...all].sort((a, b) => a.point.date.localeCompare(b.point.date))

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <div className={styles.toolbar}>
        <label className={styles.toggleLabel}>
          <span>{t.showTable}</span>
          <Toggle checked={asTable} onChange={setAsTable} label={t.showTable} />
        </label>
      </div>

      {asTable ? (
        <table className={styles.table} id={tableId} aria-label={t.tableLabel}>
          <thead>
            <tr>
              <th scope="col">{t.colDate}</th>
              <th scope="col">{t.colSection}</th>
              <th scope="col">{t.colBand}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ section, point }) => (
              <tr key={`${section}-${point.attemptId}`}>
                <td>{formatDay(point.date)}</td>
                <td>{strings.sections[section]}</td>
                <td>{formatBand(point.band)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className={styles.canvas}>
          <svg
            viewBox={`0 0 ${width} ${HEIGHT}`}
            width={width}
            height={HEIGHT}
            role="group"
            aria-label={t.chartLabel}
            className={styles.svg}
          >
            {Array.from({ length: 10 }, (_, band) => (
              <g key={band}>
                <line
                  x1={MARGIN.left}
                  x2={MARGIN.left + plot.innerW}
                  y1={plot.y(band)}
                  y2={plot.y(band)}
                  className={band === 0 ? styles.axis : styles.grid}
                />
                <text x={MARGIN.left - 8} y={plot.y(band)} className={styles.yLabel}>
                  {band}
                </text>
              </g>
            ))}
            {plot.ticks.map((tick) => (
              <text key={tick.x} x={tick.x} y={HEIGHT - 8} className={styles.xLabel}>
                {tick.label}
              </text>
            ))}

            {visible.map((section, index) => {
              const points = series[section]
              const color = `var(--series-${section})`
              const d = points
                .map((p, i) => `${i === 0 ? 'M' : 'L'}${plot.x(p.date)} ${plot.y(p.band)}`)
                .join(' ')
              const last = points[points.length - 1]
              return (
                <g key={section} style={{ color }}>
                  {points.length > 1 && (
                    <path
                      d={d}
                      data-series={section}
                      pathLength={1}
                      className={styles.line}
                      fill="none"
                    />
                  )}
                  <text
                    x={MARGIN.left + plot.innerW + 10}
                    y={labelY[index]}
                    className={styles.endLabel}
                  >
                    {strings.sections[section]} {formatBand(last.band)}
                  </text>
                  {points.map((p) => (
                    <circle
                      key={p.attemptId}
                      data-series={section}
                      cx={plot.x(p.date)}
                      cy={plot.y(p.band)}
                      r={active?.point === p ? 6 : 4.5}
                      className={styles.dot}
                      tabIndex={0}
                      role="img"
                      aria-label={tooltipText(section, p)}
                      onMouseEnter={() => setActive({ section, point: p })}
                      onMouseLeave={() => setActive(null)}
                      onFocus={() => setActive({ section, point: p })}
                      onBlur={() => setActive(null)}
                    />
                  ))}
                </g>
              )
            })}
          </svg>

          {active && (
            <div
              role="tooltip"
              className={styles.tooltip}
              style={{
                left: Math.min(Math.max(plot.x(active.point.date), 80), width - 80),
                top: plot.y(active.point.band)
              }}
            >
              {tooltipText(active.section, active.point)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
