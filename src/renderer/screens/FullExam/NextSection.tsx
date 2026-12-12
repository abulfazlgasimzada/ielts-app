import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { useToast } from '../../components/toastContext'
import { DEFAULT_SETTINGS } from '../../../shared/settings'
import { strings } from '../../strings'
import type { Test } from '../../../shared/content/schema'
import type { Section } from '../../../shared/content/parts'
import { fullExamAttempts, fullExamStage, type FullExamStage } from '../../../shared/fullExam'
import type { AttemptSummary } from '../../../shared/attempts'
import { discardFullExam } from './discard'
import { newFullExamAttempt } from './newAttempt'
import shell from '../../exam/shell/shell.module.css'
import styles from './NextSection.module.css'

const t = strings.fullExam

type Loaded = {
  stage: FullExamStage
  inProgress: AttemptSummary | null
  title: string
  previous: Section | null
}

const ORDER: Section[] = ['listening', 'reading', 'writing']

// Plain exam-style screen between two sections: no motion, no app chrome.
export function NextSection(): React.JSX.Element {
  const { fullExamId = '' } = useParams()
  const navigate = useNavigate()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [look, setLook] = useState({
    contrast: DEFAULT_SETTINGS.examContrast,
    font: DEFAULT_SETTINGS.examFontScale
  })
  const [confirming, setConfirming] = useState(false)
  const showToast = useToast()
  const starting = useRef(false)

  useEffect(() => {
    api.settings
      .get()
      .then((s) => setLook({ contrast: s.examContrast, font: s.examFontScale }))
      .catch(() => {})
  }, [])

  useEffect(() => {
    let cancelled = false
    api.attempts
      .list()
      .then(async (all) => {
        const attempts = fullExamAttempts(all, fullExamId)
        const first = Object.values(attempts)[0]
        if (!first) throw new Error('unknown full exam')
        await api.content.getTest(first.testId)
        const { stage, inProgress } = fullExamStage(attempts)
        const index = stage === 'done' ? ORDER.length : ORDER.indexOf(stage)
        const previous = index > 0 ? ORDER[index - 1] : null
        if (!cancelled) setLoaded({ stage, inProgress, title: first.testTitle, previous })
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [fullExamId])

  function discard(): void {
    setConfirming(false)
    discardFullExam(fullExamId)
      .then(() => navigate('/', { replace: true }))
      .catch(() => showToast(t.discardFailed))
  }

  const dialog = confirming && (
    <ConfirmDialog
      title={t.discardTitle}
      text={t.discardText}
      confirmLabel={t.discardYes}
      cancelLabel={t.discardNo}
      onConfirm={discard}
      onCancel={() => setConfirming(false)}
    />
  )

  if (failed) {
    return (
      <div
        className={`${shell.centered} ${styles.root}`}
        data-exam-contrast={look.contrast}
        data-exam-font={look.font}
      >
        <p>{t.loadFailed}</p>
        <button type="button" className={shell.dialogButton} onClick={() => navigate('/')}>
          {t.back}
        </button>
        <button type="button" className={shell.dialogButton} onClick={() => setConfirming(true)}>
          {t.discard}
        </button>
        {dialog}
      </div>
    )
  }
  if (!loaded)
    return <div className={styles.root} role="status" data-exam-contrast={look.contrast} />
  if (loaded.stage === 'done') return <Navigate to={`/full/${fullExamId}/results`} replace />

  const stage = loaded.stage
  const name = strings.sections[stage]

  async function start(): Promise<void> {
    if (starting.current) return
    starting.current = true
    setBusy(true)
    try {
      // look again: another click or an earlier visit may already have made the attempt
      const attempts = fullExamAttempts(await api.attempts.list(), fullExamId)
      const current = fullExamStage(attempts)
      if (current.stage === 'done') {
        navigate(`/full/${fullExamId}/results`, { replace: true })
        return
      }
      if (current.inProgress) {
        navigate(`/session/${current.inProgress.id}`, { replace: true })
        return
      }
      const test: Test = await api.content.getTest(Object.values(attempts)[0]!.testId)
      const attempt = newFullExamAttempt(test, current.stage, fullExamId)
      await api.attempts.save(attempt)
      navigate(`/session/${attempt.id}`, { replace: true })
    } catch {
      starting.current = false
      setBusy(false)
      setFailed(true)
    }
  }

  return (
    <div
      className={`${shell.centered} ${styles.root}`}
      data-exam-contrast={look.contrast}
      data-exam-font={look.font}
    >
      <h1>{loaded.previous ? t.finished(strings.sections[loaded.previous]) : loaded.title}</h1>
      <p>{t.next(name, t.details[stage])}</p>
      <button
        type="button"
        className={shell.dialogButton}
        autoFocus
        disabled={busy}
        onClick={() => void start()}
      >
        {loaded.inProgress ? t.continueSection(name) : t.start(name)}
      </button>
      <button type="button" className={shell.dialogButton} onClick={() => setConfirming(true)}>
        {t.discard}
      </button>
      {dialog}
    </div>
  )
}
