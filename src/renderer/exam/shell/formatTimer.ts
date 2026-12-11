const FIVE_MINUTES_MS = 5 * 60_000

function clock(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0')
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
}

export function isTimerUrgent(remainingMs: number): boolean {
  return remainingMs <= FIVE_MINUTES_MS
}

export function timerText(remainingMs: number): string {
  if (remainingMs < 0) return `+${clock(-remainingMs)}`
  if (remainingMs > FIVE_MINUTES_MS) return `${Math.ceil(remainingMs / 60_000)} minutes left`
  return `${clock(Math.ceil(remainingMs / 1000) * 1000)} left`
}
