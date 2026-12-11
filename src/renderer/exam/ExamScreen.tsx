import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { passageNumbers } from '../../shared/content/validate'
import { DEFAULT_SETTINGS, type Settings } from '../../shared/settings'
import { api } from '../api'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Spinner } from '../components/Spinner'
import { PassagePane } from './passage/PassagePane'
import { QuestionList } from './questions/QuestionList'
import { allQuestionNumbers, partNumber, selectedPassages } from './numbers'
import { revealQuestion } from './reveal'
import { BottomNav } from './shell/BottomNav'
import { ExamSettingsPanel } from './shell/ExamSettingsPanel'
import { InstructionStrip } from './shell/InstructionStrip'
import { PausedOverlay } from './shell/PausedOverlay'
import { ReadyScreen } from './shell/ReadyScreen'
import { SplitPane } from './shell/SplitPane'
import { TimeUpDialog } from './shell/TimeUpDialog'
import { TopBar } from './shell/TopBar'
import { useSession, type SessionHandle } from './useSession'
import { useTicker } from './useTicker'
import styles from './ExamScreen.module.css'

const TIME_UP_AUTO_CLOSE_MS = 5000

type ExamSettings = Pick<Settings, 'candidateName' | 'examFontScale' | 'examContrast'>

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])') !==
    null
  )
}

function ExamView({
  session,
  settings,
  onSettingsChange
}: {
  session: SessionHandle
  settings: ExamSettings
  onSettingsChange: (patch: Partial<ExamSettings>) => void
}): React.JSX.Element {
  const { test, attempt, state, dispatch, saved, saveFailed, flush } = session
  const navigate = useNavigate()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [confirming, setConfirming] = useState<'submit' | 'finish' | null>(null)
  const [timerHidden, setTimerHidden] = useState(false)
  const [timeUpAcknowledged, setTimeUpAcknowledged] = useState(false)

  const passages = selectedPassages(test, state)
  const passage = passages[state.currentPassageIndex]
  const numbers = passageNumbers(passage)
  const order = allQuestionNumbers(test, state)
  const timeUp = state.status === 'submitted' && state.mode === 'exam' && state.remainingMs === 0
  const modalOpen = settingsOpen || confirming !== null || state.status !== 'running'

  useTicker(state.status === 'running', (deltaMs) => dispatch({ type: 'tick', deltaMs }))

  useEffect(() => {
    if (!timeUp) return
    const id = setTimeout(() => setTimeUpAcknowledged(true), TIME_UP_AUTO_CLOSE_MS)
    return () => clearTimeout(id)
  }, [timeUp])

  useEffect(() => {
    if (saved && (!timeUp || timeUpAcknowledged)) {
      navigate(`/results/${attempt.id}`, { replace: true })
    }
  }, [saved, timeUp, timeUpAcknowledged, navigate, attempt.id])

  const goToNeighbour = useCallback(
    (offset: number) => {
      const current = state.currentQuestion
      const target = current === null ? undefined : order[order.indexOf(current) + offset]
      if (target === undefined) return
      dispatch({ type: 'goToQuestion', number: target })
      revealQuestion(target)
    },
    [state.currentQuestion, order, dispatch]
  )

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (modalOpen || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      if (isTypingTarget(event.target)) return
      if (event.target instanceof HTMLElement && event.target.closest('[role="separator"]')) return
      goToNeighbour(event.key === 'ArrowLeft' ? -1 : 1)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [modalOpen, goToNeighbour])

  async function exit(): Promise<void> {
    await flush()
    navigate(`/tests/${attempt.testId}`)
  }

  function confirmSubmit(): void {
    setConfirming(null)
    dispatch({ type: 'submit' })
  }

  const unanswered = order.filter((n) => state.responses[n] === undefined).length

  return (
    <div
      className={styles.root}
      data-exam-contrast={settings.examContrast}
      data-exam-font={settings.examFontScale}
    >
      <TopBar
        candidateName={settings.candidateName}
        mode={state.mode}
        remainingMs={state.remainingMs}
        timerHidden={timerHidden}
        onToggleTimer={() => setTimerHidden((hidden) => !hidden)}
        onOpenSettings={() => setSettingsOpen(true)}
        onPause={() => dispatch({ type: 'pause' })}
        onExit={() => void exit()}
      />
      {saveFailed && (
        <div role="alert" className={styles.alert}>
          Your answers could not be saved.
          <button type="button" onClick={() => void flush()}>
            Try again
          </button>
        </div>
      )}
      {state.status === 'ready' ? (
        <ReadyScreen title={test.title} state={state} onStart={() => dispatch({ type: 'start' })} />
      ) : (
        <>
          <InstructionStrip
            part={partNumber(test, passage)}
            first={numbers[0]}
            last={numbers[numbers.length - 1]}
          />
          <SplitPane
            left={<PassagePane passage={passage} />}
            right={<QuestionList numbers={numbers} />}
          />
          <BottomNav
            test={test}
            state={state}
            dispatch={dispatch}
            onSubmit={() => setConfirming('submit')}
            onFinish={() => setConfirming('finish')}
          />
        </>
      )}
      {state.status === 'paused' && (
        <PausedOverlay mode={state.mode} onContinue={() => dispatch({ type: 'resume' })} />
      )}
      {settingsOpen && (
        <ExamSettingsPanel
          fontScale={settings.examFontScale}
          contrast={settings.examContrast}
          onChange={onSettingsChange}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {confirming && (
        <ConfirmDialog
          title={confirming === 'submit' ? 'Submit your answers?' : 'Finish this practice?'}
          text={
            unanswered > 0
              ? `${unanswered} ${unanswered === 1 ? 'question is' : 'questions are'} still unanswered.`
              : 'You cannot change your answers after you submit.'
          }
          confirmLabel={confirming === 'submit' ? 'Submit' : 'Finish'}
          cancelLabel="Go back"
          onConfirm={confirmSubmit}
          onCancel={() => setConfirming(null)}
        />
      )}
      {timeUp && !timeUpAcknowledged && (
        <TimeUpDialog onClose={() => setTimeUpAcknowledged(true)} />
      )}
    </div>
  )
}

export function ExamScreen(): React.JSX.Element {
  const { attemptId = '' } = useParams()
  const session = useSession(attemptId)
  const [settings, setSettings] = useState<ExamSettings | null>(null)

  useEffect(() => {
    api.settings
      .get()
      .then(setSettings)
      .catch(() => setSettings(DEFAULT_SETTINGS))
  }, [])

  function changeSettings(patch: Partial<ExamSettings>): void {
    setSettings((current) => (current ? { ...current, ...patch } : current))
    void api.settings.set(patch)
  }

  if ('error' in session) return <div className={styles.status}>{session.error}</div>
  if ('loading' in session || settings === null) {
    return (
      <div className={styles.status}>
        <Spinner />
      </div>
    )
  }
  return <ExamView session={session} settings={settings} onSettingsChange={changeSettings} />
}
