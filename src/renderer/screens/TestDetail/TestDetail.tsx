import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api'
import { Button } from '../../components/Button'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { PageTransition } from '../../components/PageTransition'
import { Segmented } from '../../components/Segmented'
import { Spinner } from '../../components/Spinner'
import { Toggle } from '../../components/Toggle'
import { useToast } from '../../components/toastContext'
import { strings } from '../../strings'
import type { Attempt } from '../../../shared/attempts'
import type { Test } from '../../../shared/content/schema'
import { isReadingExamEligible, partNumbers } from '../../../shared/content/validate'
import { createSession } from '../../../shared/exam/session'
import styles from './TestDetail.module.css'

const t = strings.detail

type Mode = 'practice' | 'exam'

export function TestDetail(): React.JSX.Element {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const showToast = useToast()
  const [test, setTest] = useState<Test | null>(null)
  const [missing, setMissing] = useState(false)
  const [mode, setMode] = useState<Mode>('practice')
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [timerEnabled, setTimerEnabled] = useState(true)
  const [oldAttempt, setOldAttempt] = useState<Attempt | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [starting, setStarting] = useState(false)

  useEffect(() => {
    if (!id) return
    api.content
      .getTest(id)
      .then((loaded) => {
        setTest(loaded)
        setPicked(new Set(loaded.reading?.passages.map((p) => p.id)))
      })
      .catch(() => setMissing(true))
    api.attempts
      .inProgressFor(id)
      .then(setOldAttempt)
      .catch(() => showToast(strings.errors.load))
  }, [id, showToast])

  if (missing) {
    return (
      <PageTransition>
        <p>{t.notFound}</p>
      </PageTransition>
    )
  }
  if (!test) return <Spinner />

  const passages = test.reading?.passages ?? []
  const examEligible = isReadingExamEligible(test)
  const canStart = mode === 'exam' || picked.size > 0

  function togglePassage(passageId: string): void {
    setPicked((prev) => {
      const next = new Set(prev)
      if (!next.delete(passageId)) next.add(passageId)
      return next
    })
  }

  async function createAttempt(loaded: Test, testId: string): Promise<void> {
    const now = new Date().toISOString()
    const attempt: Attempt = {
      id: crypto.randomUUID(),
      testId,
      testTitle: loaded.title,
      section: 'reading',
      mode,
      createdAt: now,
      updatedAt: now,
      session: createSession(loaded, {
        section: 'reading',
        mode,
        partIds: [...picked],
        timerEnabled
      }),
      result: null
    }
    await api.attempts.save(attempt)
    navigate(`/session/${attempt.id}`)
  }

  async function begin(replace: boolean): Promise<void> {
    if (!test || !id || starting) return
    setStarting(true)
    try {
      if (replace && oldAttempt) {
        await api.attempts.remove(oldAttempt.id)
        setOldAttempt(null)
      }
      await createAttempt(test, id)
    } catch {
      showToast(t.startFailed)
      setStarting(false)
    }
  }

  function start(): void {
    if (oldAttempt) setConfirming(true)
    else void begin(false)
  }

  return (
    <PageTransition>
      <h1 className={styles.title}>{test.title}</h1>

      <div className={styles.panel}>
        <h2 className={styles.heading}>{t.mode}</h2>
        <Segmented
          label={t.mode}
          value={mode}
          onChange={setMode}
          options={[
            { value: 'practice', label: t.practice },
            { value: 'exam', label: t.exam, disabled: !examEligible }
          ]}
        />
        {!examEligible && <p className={styles.note}>{t.examUnavailable}</p>}
      </div>

      {mode === 'practice' ? (
        <div className={styles.panel}>
          <h2 className={styles.heading}>{t.pickPassages}</h2>
          <ul className={styles.passages}>
            {passages.map((passage) => (
              <li key={passage.id}>
                <label className={styles.passage}>
                  <input
                    type="checkbox"
                    checked={picked.has(passage.id)}
                    onChange={() => togglePassage(passage.id)}
                  />
                  <span>{passage.title}</span>
                  <span className={styles.meta}>
                    {partNumbers(passage).length} {t.questions}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <div className={styles.timer}>
            <span>{t.timer}</span>
            <Toggle checked={timerEnabled} onChange={setTimerEnabled} label={t.timer} />
          </div>
        </div>
      ) : (
        <div className={styles.panel}>
          <p>{t.examInfo}</p>
        </div>
      )}

      <div className={styles.actions}>
        <Button variant="primary" size="l" disabled={!canStart || starting} onClick={start}>
          {t.start}
        </Button>
        {oldAttempt && !confirming && (
          <Link to={`/session/${oldAttempt.id}`} className={styles.continue}>
            {t.continueOld}
          </Link>
        )}
      </div>

      {confirming && (
        <ConfirmDialog
          title={t.confirmTitle}
          text={t.confirmText}
          confirmLabel={t.confirmYes}
          cancelLabel={t.confirmNo}
          onConfirm={() => {
            setConfirming(false)
            void begin(true)
          }}
          onCancel={() => setConfirming(false)}
        />
      )}
    </PageTransition>
  )
}
