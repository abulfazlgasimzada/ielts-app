import { strings } from '../../strings'
import { isTimerUrgent, timerText } from './formatTimer'
import styles from './shell.module.css'

type Props = {
  candidateName: string
  mode: 'practice' | 'exam'
  canPause: boolean
  remainingMs: number | null
  timerHidden: boolean
  onToggleTimer: () => void
  onOpenSettings: () => void
  onPause: () => void
  onExit: () => void
  /** Listening only. `playingPart` is null once the audio is over. */
  audio?: { playingPart: number | null; volume: number; onVolume: (value: number) => void }
}

export function TopBar({
  candidateName,
  mode,
  canPause,
  remainingMs,
  timerHidden,
  onToggleTimer,
  onOpenSettings,
  onPause,
  onExit,
  audio
}: Props): React.JSX.Element {
  const practice = mode === 'practice'
  return (
    <header className={styles.topBar}>
      <div className={styles.candidate}>
        <span className={styles.candidateLabel}>Candidate</span>
        <span>{candidateName} – xxxxx</span>
      </div>
      <div className={styles.timer} aria-live="off">
        {remainingMs !== null && !timerHidden && (
          <span
            data-testid="exam-timer"
            className={isTimerUrgent(remainingMs) ? styles.urgent : undefined}
          >
            {timerText(remainingMs)}
          </span>
        )}
      </div>
      <div className={styles.topActions}>
        {audio && mode === 'exam' && (
          <>
            {audio.playingPart !== null && (
              <span className={styles.audioStatus}>
                {strings.listening.audioPlaying(audio.playingPart)}
              </span>
            )}
            <label className={styles.audioVolume}>
              {strings.listening.volume}
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={audio.volume}
                onChange={(e) => audio.onVolume(Number(e.target.value))}
              />
            </label>
          </>
        )}
        <button type="button" className={styles.textButton} onClick={onOpenSettings}>
          Settings
        </button>
        {remainingMs !== null && (
          <button type="button" className={styles.textButton} onClick={onToggleTimer}>
            {timerHidden ? 'Show timer' : 'Hide timer'}
          </button>
        )}
        {practice && canPause && (
          <button type="button" className={styles.textButton} onClick={onPause}>
            Pause
          </button>
        )}
        {practice && (
          <button type="button" className={styles.textButton} onClick={onExit}>
            Exit
          </button>
        )}
      </div>
    </header>
  )
}
