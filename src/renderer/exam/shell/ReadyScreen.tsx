import type { SessionState } from '../../../shared/exam/session'
import styles from './shell.module.css'

type Props = { title: string; state: SessionState; onStart: () => void }

function rules(state: SessionState): string {
  if (state.mode === 'exam') return '60 minutes · no pause · auto-submit'
  const parts = state.passageIds.length === 1 ? '1 passage' : `${state.passageIds.length} passages`
  const timer = state.timeLimitMs === null ? 'no timer' : `${state.timeLimitMs / 60_000} minutes`
  return `Practice · ${parts} · ${timer} · you can pause`
}

export function ReadyScreen({ title, state, onStart }: Props): React.JSX.Element {
  return (
    <div className={styles.centered}>
      <h1>{title}</h1>
      <p>{rules(state)}</p>
      <button type="button" className={styles.dialogButton} autoFocus onClick={onStart}>
        Start test
      </button>
    </div>
  )
}
