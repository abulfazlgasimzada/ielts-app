import type { AttemptSummary } from '../../../shared/attempts'
import { writingBand } from '../../../shared/writing'
import { strings } from '../../strings'
import { formatBand } from './formatBand'

export function writingScoreLabel(attempt: Pick<AttemptSummary, 'grades'>): string {
  const band = writingBand(attempt.grades?.['1'], attempt.grades?.['2'])
  return band === null ? strings.writing.notGraded : `${strings.results.band} ${formatBand(band)}`
}
