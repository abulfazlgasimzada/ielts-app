import { strings } from '../../strings'
import styles from './listening.module.css'

type Props = {
  positionMs: number
  durationMs: number
  isPlaying: boolean
  volume: number
  onVolume: (value: number) => void
  onToggle: () => void
  onSeek: (ms: number) => void
}

const SKIP_MS = 5000

function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const seconds = String(total % 60).padStart(2, '0')
  return `${Math.floor(total / 60)}:${seconds}`
}

export function PracticePlayer({
  positionMs,
  durationMs,
  isPlaying,
  volume,
  onVolume,
  onToggle,
  onSeek
}: Props): React.JSX.Element {
  const t = strings.listening
  return (
    <div className={styles.player} role="group" aria-label="Audio player">
      <button type="button" onClick={onToggle}>
        {isPlaying ? t.pause : t.play}
      </button>
      <button type="button" onClick={() => onSeek(positionMs - SKIP_MS)}>
        {t.back}
      </button>
      <button type="button" onClick={() => onSeek(positionMs + SKIP_MS)}>
        {t.forward}
      </button>
      <input
        type="range"
        className={styles.seek}
        aria-label={t.seek}
        min={0}
        max={durationMs}
        step={1000}
        value={Math.min(positionMs, durationMs)}
        onChange={(e) => onSeek(Number(e.target.value))}
      />
      <span className={styles.time}>
        {clock(positionMs)} / {clock(durationMs)}
      </span>
      <label className={styles.volume}>
        {t.volume}
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          onChange={(e) => onVolume(Number(e.target.value))}
        />
      </label>
    </div>
  )
}
