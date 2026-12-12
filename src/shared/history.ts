import type { AttemptSummary } from './attempts'
import type { Section } from './content/parts'
import { writingBand } from './writing'

export interface BandPoint {
  date: string
  band: number
  attemptId: string
}

export interface SectionStats {
  attempts: number
  latest: number | null
  best: number | null
}

const SECTIONS: Section[] = ['reading', 'listening', 'writing']

export function attemptBand(a: AttemptSummary): number | null {
  if (!a.result) return null
  if (a.section === 'writing') return writingBand(a.grades?.['1'], a.grades?.['2'])
  return a.result.band
}

export function bandSeries(list: AttemptSummary[]): Record<Section, BandPoint[]> {
  const out: Record<Section, BandPoint[]> = { reading: [], listening: [], writing: [] }
  for (const a of list) {
    const band = attemptBand(a)
    if (band === null) continue
    out[a.section].push({ date: a.createdAt, band, attemptId: a.id })
  }
  for (const s of SECTIONS) out[s].sort((x, y) => x.date.localeCompare(y.date))
  return out
}

export function sectionStats(list: AttemptSummary[]): Record<Section, SectionStats> {
  const series = bandSeries(list)
  const out = {} as Record<Section, SectionStats>
  for (const s of SECTIONS) {
    const bands = series[s].map((p) => p.band)
    out[s] = {
      attempts: bands.length,
      latest: bands.length ? bands[bands.length - 1] : null,
      best: bands.length ? Math.max(...bands) : null
    }
  }
  return out
}
