import type { SessionState } from '../../../shared/exam/session'
import styles from './shell.module.css'

type Props = { title: string; state: SessionState; onStart: () => void }

function rules(state: SessionState): string {
  const listening = state.section === 'listening'
  const writing = state.section === 'writing'
  if (state.mode === 'exam' && writing) return '60 minutes · 2 tasks · no pause · auto-submit'
  if (state.mode === 'exam') {
    const minutes = listening ? Math.ceil((state.timeLimitMs ?? 0) / 60_000) : 60
    return `${minutes} minutes · no pause · auto-submit`
  }
  const noun = writing ? 'task' : listening ? 'part' : 'passage'
  const parts = `${state.partIds.length} ${noun}${state.partIds.length === 1 ? '' : 's'}`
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
