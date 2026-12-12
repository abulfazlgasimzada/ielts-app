import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { Passage } from '../../shared/content/schema'
import { partNumbers } from '../../shared/content/validate'
import { PRACTICE_MS_WRITING } from '../../shared/config'
import { scoreResponses } from '../../shared/scoring/score'
import { DEFAULT_SETTINGS, type Settings } from '../../shared/settings'
import { api } from '../api'
import { useToast } from '../components/toastContext'
import { SoundCheck } from './audio/SoundCheck'
import { useDebouncedSave } from './audio/useDebouncedSave'
import { ListeningView } from './listening/ListeningView'
import { WritingView } from './writing/WritingView'
import { PassagePane } from './passage/PassagePane'
import { QuestionList } from './questions/QuestionList'
import { allQuestionNumbers, partNumber, selectedParts, writingTask } from './numbers'
import { revealQuestion } from './reveal'
import { BottomNav } from './shell/BottomNav'
import { ExamConfirmDialog } from './shell/ExamConfirmDialog'
import { ExamSettingsPanel } from './shell/ExamSettingsPanel'
import { InstructionStrip } from './shell/InstructionStrip'
import { PausedOverlay } from './shell/PausedOverlay'
import { ReadyScreen } from './shell/ReadyScreen'
import { SplitPane } from './shell/SplitPane'
import { TimeUpDialog } from './shell/TimeUpDialog'
import { TopBar } from './shell/TopBar'
import type { TimerStore } from './timerStore'
import { useRemainingMs } from './timerStore'
import { useSession, type SessionHandle } from './useSession'
import { useTicker } from './useTicker'
import styles from './ExamScreen.module.css'

const TIME_UP_AUTO_CLOSE_MS = 5000

type ExamSettings = Pick<
  Settings,
  'candidateName' | 'examFontScale' | 'examContrast' | 'audioVolume'
>

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])') !==
    null
  )
}

// A file dropped on the window would navigate away from the exam.
function blockFileDrag(event: React.DragEvent): void {
  if (Array.from(event.dataTransfer?.types ?? []).includes('Files')) event.preventDefault()
}

function LiveTopBar({
  timer,
  ...props
}: { timer: TimerStore } & Omit<
  React.ComponentProps<typeof TopBar>,
  'remainingMs'
>): React.JSX.Element {
  return <TopBar {...props} remainingMs={useRemainingMs(timer)} />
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
  const { test, attempt, state, dispatch, saved, saveFailed, justSubmitted, timer, flush } = session
  const navigate = useNavigate()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [confirming, setConfirming] = useState<'submit' | 'finish' | null>(null)
  const [timerHidden, setTimerHidden] = useState(false)
  const [timeUpAcknowledged, setTimeUpAcknowledged] = useState(false)

  const { section, partIds, currentPartIndex } = state
  const listening = section === 'listening'
  const writing = section === 'writing'
  const clipboard = useRef('')
  const part = useMemo(
    () => selectedParts(test, { section, partIds })[currentPartIndex],
    [test, section, partIds, currentPartIndex]
  )
  const passage: Passage | undefined = useMemo(
    () => (listening || writing ? undefined : test.reading?.passages.find((p) => p.id === part.id)),
    [test, listening, writing, part]
  )
  const task = useMemo(() => (writing ? writingTask(test, part) : undefined), [test, writing, part])
  const passageAnnotations = useMemo(() => {
    const blockIds = new Set(passage?.blocks.map((b) => b.id))
    return state.annotations.filter((a) => blockIds.has(a.blockId))
  }, [passage, state.annotations])
  const numbers = useMemo(() => partNumbers(part), [part])
  const order = useMemo(
    () => allQuestionNumbers(test, { section, partIds }),
    [test, section, partIds]
  )
  const [volume, setVolume] = useState(settings.audioVolume)
  const [soundCheck, setSoundCheck] = useState(false)
  const saveVolume = useDebouncedSave((value: number) => {
    api.settings.set({ audioVolume: value }).catch(() => {})
  })
  function changeVolume(value: number): void {
    setVolume(value)
    saveVolume(value)
  }
  const audioPart = selectedParts(test, state)[state.audio?.partIndex ?? 0]
  const timeUp =
    justSubmitted &&
    state.status === 'submitted' &&
    state.mode === 'exam' &&
    state.remainingMs === 0
  const modalOpen = settingsOpen || confirming !== null || state.status !== 'running'

  if ((state.status === 'paused' || state.status === 'submitted') && (settingsOpen || confirming)) {
    setSettingsOpen(false)
    setConfirming(null)
  }

  useTicker(state.status === 'running', (deltaMs) => dispatch({ type: 'tick', deltaMs }))

  useEffect(() => {
    if (!timeUp) return
    const id = setTimeout(() => setTimeUpAcknowledged(true), TIME_UP_AUTO_CLOSE_MS)
    return () => clearTimeout(id)
  }, [timeUp])

  useEffect(() => {
    if (saved && (!timeUp || timeUpAcknowledged)) {
      // a full exam shows its results only at the end, so go on to the next section
      const target = attempt.fullExamId ? `/full/${attempt.fullExamId}` : `/results/${attempt.id}`
      navigate(target, { replace: true })
    }
  }, [saved, timeUp, timeUpAcknowledged, navigate, attempt.id, attempt.fullExamId])

  const onKeyDownRef = useRef<(event: KeyboardEvent) => void>(() => {})

  useEffect(() => {
    onKeyDownRef.current = (event) => {
      if (modalOpen || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      if (isTypingTarget(event.target)) return
      if (event.target instanceof HTMLElement && event.target.closest('[role="separator"]')) return
      const current = state.currentQuestion
      const offset = event.key === 'ArrowLeft' ? -1 : 1
      const target = current === null ? undefined : order[order.indexOf(current) + offset]
      if (target === undefined) return
      dispatch({ type: 'goToQuestion', number: target })
      revealQuestion(target)
    }
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent): void => onKeyDownRef.current(event)
    document.addEventListener('keydown', listener)
    return () => document.removeEventListener('keydown', listener)
  }, [])

  async function exit(): Promise<void> {
    if (await flush()) navigate(`/tests/${attempt.testId}`)
  }

  function confirmSubmit(): void {
    setConfirming(null)
    dispatch({ type: 'submit' })
  }

  const toggleTimer = useCallback(() => setTimerHidden((hidden) => !hidden), [])
  const openSettings = useCallback(() => setSettingsOpen(true), [])
  const pause = useCallback(() => dispatch({ type: 'pause' }), [dispatch])
  const askSubmit = useCallback(() => setConfirming('submit'), [])
  const askFinish = useCallback(() => setConfirming('finish'), [])

  const onAnswer = useCallback(
    (number: number, value: string | null) => dispatch({ type: 'answer', number, value }),
    [dispatch]
  )
  const checked = state.mode === 'practice' && state.checkedPartIds.includes(part.id)
  const locked = state.status !== 'running' || checked
  const review = useMemo(
    () => (checked ? scoreResponses([part], state.responses).perQuestion : undefined),
    [checked, part, state.responses]
  )

  const unanswered = writing
    ? state.partIds.length -
      selectedParts(test, state).filter((p) => {
        const number = writingTask(test, p)?.number
        return number !== undefined && state.responses[number] !== undefined
      }).length
    : order.filter((n) => state.responses[n] === undefined).length
  const noun = writing ? 'task' : 'question'

  return (
    <div
      className={styles.root}
      data-exam-contrast={settings.examContrast}
      data-exam-font={settings.examFontScale}
      onDragOver={blockFileDrag}
      onDrop={blockFileDrag}
    >
      <LiveTopBar
        timer={timer}
        candidateName={settings.candidateName}
        mode={state.mode}
        canPause={state.status === 'running'}
        timerHidden={timerHidden}
        onToggleTimer={toggleTimer}
        onOpenSettings={openSettings}
        onPause={pause}
        onExit={() => void exit()}
        audio={
          listening
            ? {
                playingPart:
                  state.status !== 'running' || state.audio?.finished || !audioPart
                    ? null
                    : partNumber(test, section, audioPart),
                volume,
                onVolume: changeVolume
              }
            : undefined
        }
      />
      {saveFailed && (
        <div role="alert" className={styles.alert}>
          Your answers could not be saved.
          <button type="button" onClick={() => void flush()}>
            Try again
          </button>
        </div>
      )}
      {state.status === 'ready' && soundCheck ? (
        <SoundCheck
          volume={volume}
          onVolume={setVolume}
          onContinue={() => dispatch({ type: 'start' })}
        />
      ) : state.status === 'ready' ? (
        <ReadyScreen
          title={test.title}
          state={state}
          onStart={() =>
            listening && state.mode === 'exam' ? setSoundCheck(true) : dispatch({ type: 'start' })
          }
        />
      ) : (
        <>
          <InstructionStrip
            part={partNumber(test, section, part)}
            first={numbers[0]}
            last={numbers[numbers.length - 1]}
            section={section}
            writing={
              task && {
                minutes: PRACTICE_MS_WRITING[task.number] / 60_000,
                minWords: task.minWords
              }
            }
          />
          {task ? (
            <WritingView
              key={task.id}
              task={task}
              testId={attempt.testId}
              value={state.responses[task.number] ?? ''}
              onChange={(text) => onAnswer(task.number, text)}
              mode={state.mode}
              clipboard={clipboard}
              readOnly={state.status !== 'running'}
            />
          ) : listening ? (
            <ListeningView
              key={state.mode === 'practice' ? state.audio?.partIndex : 'exam'}
              test={test}
              testId={attempt.testId}
              state={state}
              dispatch={dispatch}
              volume={volume}
              onVolume={changeVolume}
              onAnswer={onAnswer}
              review={review}
              locked={locked}
              checked={checked}
            />
          ) : (
            passage && (
              <SplitPane
                left={
                  <PassagePane
                    passage={passage}
                    testId={attempt.testId}
                    annotations={passageAnnotations}
                    dispatch={dispatch}
                  />
                }
                right={
                  <QuestionList
                    groups={passage.groups}
                    testId={attempt.testId}
                    responses={state.responses}
                    onAnswer={onAnswer}
                    review={review}
                    locked={locked}
                  />
                }
              />
            )
          )}
          <BottomNav
            test={test}
            state={state}
            dispatch={dispatch}
            onSubmit={askSubmit}
            onFinish={askFinish}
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
        <ExamConfirmDialog
          title={confirming === 'submit' ? 'Submit your answers?' : 'Finish this practice?'}
          text={
            unanswered > 0
              ? `${unanswered} ${unanswered === 1 ? `${noun} is` : `${noun}s are`} still unanswered.`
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

function LoadedExam({ attemptId }: { attemptId: string }): React.JSX.Element {
  const session = useSession(attemptId)
  const toast = useToast()
  const [settings, setSettings] = useState<ExamSettings | null>(null)

  useEffect(() => {
    api.settings
      .get()
      .then(setSettings)
      .catch(() => setSettings(DEFAULT_SETTINGS))
  }, [])

  function changeSettings(patch: Partial<ExamSettings>): void {
    setSettings((current) => (current ? { ...current, ...patch } : current))
    api.settings.set(patch).catch(() => toast('Could not save your settings.'))
  }

  if ('error' in session) return <div className={styles.status}>{session.error}</div>
  if ('loading' in session || settings === null) {
    return (
      <div className={styles.status} role="status">
        Loading…
      </div>
    )
  }
  return <ExamView session={session} settings={settings} onSettingsChange={changeSettings} />
}

export function ExamScreen(): React.JSX.Element {
  const { attemptId = '' } = useParams()
  return <LoadedExam key={attemptId} attemptId={attemptId} />
}
