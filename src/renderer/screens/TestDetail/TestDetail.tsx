import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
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
import type { Test, WritingTask } from '../../../shared/content/schema'
import { sectionParts, type Section } from '../../../shared/content/parts'
import {
  isListeningExamEligible,
  isReadingExamEligible,
  isWritingExamEligible,
  partNumbers
} from '../../../shared/content/validate'
import { createSession } from '../../../shared/exam/session'
import { newFullExamAttempt } from '../FullExam/newAttempt'
import styles from './TestDetail.module.css'

const t = strings.detail

type Mode = 'practice' | 'exam'

function clock(totalSec: number): string {
  const sec = Math.round(totalSec)
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

function firstSection(test: Test, wanted: string | null): Section {
  if (wanted === 'listening' && test.listening) return 'listening'
  if (wanted === 'writing' && test.writing) return 'writing'
  if (test.reading) return 'reading'
  return test.listening ? 'listening' : 'writing'
}

function taskLength(task: WritingTask | undefined): string {
  if (!task) return ''
  return strings.writing.taskLength(task.minWords, task.number === 1 ? 20 : 40)
}

export function TestDetail(): React.JSX.Element {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const showToast = useToast()
  const [test, setTest] = useState<Test | null>(null)
  const [missing, setMissing] = useState(false)
  const [section, setSection] = useState<Section>('reading')
  const [mode, setMode] = useState<Mode>('practice')
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [timerEnabled, setTimerEnabled] = useState(true)
  const [oldAttempt, setOldAttempt] = useState<Attempt | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [starting, setStarting] = useState(false)
  const [fullPending, setFullPending] = useState(false)

  useEffect(() => {
    if (!id) return
    api.content
      .getTest(id)
      .then((loaded) => {
        const first = firstSection(loaded, params.get('section'))
        setTest(loaded)
        setSection(first)
        setPicked(new Set(sectionParts(loaded, first).map((p) => p.id)))
      })
      .catch(() => setMissing(true))
    api.attempts
      .inProgressFor(id)
      .then(setOldAttempt)
      .catch(() => showToast(strings.errors.load))
    // the section param only picks the starting tab
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, showToast])

  if (missing) {
    return (
      <PageTransition>
        <p>{t.notFound}</p>
      </PageTransition>
    )
  }
  if (!test) return <Spinner />

  const listening = section === 'listening'
  const parts = sectionParts(test, section)
  const writing = section === 'writing'
  const examEligible = writing
    ? isWritingExamEligible(test)
    : listening
      ? isListeningExamEligible(test)
      : isReadingExamEligible(test)
  const tasks = new Map(test.writing?.tasks.map((task) => [task.id, task]))
  const sectionOptions = (['reading', 'listening', 'writing'] as const)
    .filter((name) => test[name])
    .map((name) => ({ value: name, label: strings.sections[name] }))
  const durations = new Map(test.listening?.parts.map((p) => [p.id, p.audio.durationSec]))
  const examMinutes = Math.round([...durations.values()].reduce((a, b) => a + b, 0) / 60)
  const fullEligible =
    isListeningExamEligible(test) && isReadingExamEligible(test) && isWritingExamEligible(test)
  // Coming from a section list (Home → Reading) keeps the page on that section.
  const fromList = sectionOptions.some((option) => option.value === params.get('section'))
  const hasSwitch = !fromList && sectionOptions.length > 1
  const canStart = mode === 'exam' || picked.size > 0

  function changeSection(next: Section): void {
    if (!test) return
    setSection(next)
    setPicked(new Set(sectionParts(test, next).map((p) => p.id)))
    setMode('practice')
  }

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
      section,
      mode,
      createdAt: now,
      updatedAt: now,
      session: createSession(loaded, {
        section,
        mode,
        partIds: [...picked],
        timerEnabled
      }),
      result: null
    }
    await api.attempts.save(attempt)
    navigate(`/session/${attempt.id}`)
  }

  async function createFullExam(loaded: Test): Promise<void> {
    const attempt = newFullExamAttempt(loaded, 'listening', crypto.randomUUID())
    await api.attempts.save(attempt)
    navigate(`/session/${attempt.id}`)
  }

  async function begin(replace: boolean, full = false): Promise<void> {
    if (!test || !id || starting) return
    setStarting(true)
    try {
      if (replace && oldAttempt) {
        await api.attempts.remove(oldAttempt.id)
        setOldAttempt(null)
      }
      if (full) await createFullExam(test)
      else await createAttempt(test, id)
    } catch {
      showToast(t.startFailed)
      setStarting(false)
    }
  }

  function start(full = false): void {
    setFullPending(full)
    if (oldAttempt) setConfirming(true)
    else void begin(false, full)
  }

  return (
    <PageTransition>
      <h1 className={styles.title}>{test.title}</h1>

      {fullEligible && !fromList && (
        <div className={styles.panel}>
          <h2 className={styles.heading}>{t.fullExamTitle}</h2>
          <p className={styles.fullInfo}>{t.fullExamInfo}</p>
          <Button variant="secondary" disabled={starting} onClick={() => start(true)}>
            {t.fullExamStart}
          </Button>
        </div>
      )}

      {hasSwitch && (
        <div className={styles.panel}>
          <h2 className={styles.heading}>{t.section}</h2>
          <Segmented
            label={t.section}
            value={section}
            onChange={changeSection}
            options={sectionOptions}
          />
        </div>
      )}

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
        {!examEligible && (
          <p className={styles.note}>
            {writing
              ? strings.writing.examUnavailable
              : listening
                ? t.listeningExamUnavailable
                : t.examUnavailable}
          </p>
        )}
      </div>

      {mode === 'practice' ? (
        <div className={styles.panel}>
          <h2 className={styles.heading}>
            {writing ? strings.writing.pickTasks : listening ? t.pickParts : t.pickPassages}
          </h2>
          <ul className={styles.passages}>
            {parts.map((passage) => (
              <li key={passage.id}>
                <label className={styles.passage}>
                  <input
                    type="checkbox"
                    checked={picked.has(passage.id)}
                    onChange={() => togglePassage(passage.id)}
                  />
                  <span>{passage.title}</span>
                  <span className={styles.meta}>
                    {writing
                      ? taskLength(tasks.get(passage.id))
                      : `${listening ? `${clock(durations.get(passage.id) ?? 0)} · ` : ''}${partNumbers(passage).length} ${t.questions}`}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <div className={styles.timer}>
            <span>{writing ? strings.writing.timer : listening ? t.listeningTimer : t.timer}</span>
            <Toggle checked={timerEnabled} onChange={setTimerEnabled} label={t.timer} />
          </div>
        </div>
      ) : (
        <div className={styles.panel}>
          <p>
            {writing
              ? strings.writing.examInfo
              : listening
                ? t.listeningExamInfo(examMinutes)
                : t.examInfo}
          </p>
        </div>
      )}

      <div className={styles.actions}>
        <Button variant="primary" size="l" disabled={!canStart || starting} onClick={() => start()}>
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
            void begin(true, fullPending)
          }}
          onCancel={() => setConfirming(false)}
        />
      )}
    </PageTransition>
  )
}
