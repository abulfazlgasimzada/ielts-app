import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../api'
import { Button } from '../../components/Button'
import { Card } from '../../components/Card'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { PageTransition } from '../../components/PageTransition'
import { useToast } from '../../components/toastContext'
import { strings } from '../../strings'
import type { Attempt, AttemptSummary } from '../../../shared/attempts'
import { fullExamAttempts, fullExamStage, pendingFullExams } from '../../../shared/fullExam'
import { discardFullExam } from '../FullExam/discard'
import { writingScoreLabel } from '../Results/writingLabel'
import styles from './Home.module.css'

const t = strings.home
const DISMISSED_KEY = 'dismissedUpdate'

type FinishedAttempt = AttemptSummary & { result: NonNullable<AttemptSummary['result']> }

function hasResult(attempt: AttemptSummary): attempt is FinishedAttempt {
  return attempt.result !== null
}

function scoreLabel(attempt: FinishedAttempt): string {
  if (attempt.section === 'writing') return writingScoreLabel(attempt)
  const { result } = attempt
  return result.band === null ? `${result.raw}/${result.total}` : `${t.band} ${result.band}`
}

const sectionNames = strings.sections

type PendingFull = {
  id: string
  testId: string
  title: string
  next: string
  attemptId: string | null
  missing: boolean
}

function pendingFull(all: AttemptSummary[]): PendingFull[] {
  return pendingFullExams(all).map((id) => {
    const attempts = fullExamAttempts(all, id)
    const { stage, inProgress } = fullExamStage(attempts)
    const first = Object.values(attempts)[0]
    return {
      id,
      testId: first?.testId ?? '',
      title: first?.testTitle ?? '',
      next: stage === 'done' ? '' : sectionNames[stage],
      attemptId: inProgress?.id ?? null,
      missing: false
    }
  })
}

export function Home(): React.JSX.Element {
  const navigate = useNavigate()
  const showToast = useToast()
  const [pending, setPending] = useState<Attempt | null>(null)
  const [recent, setRecent] = useState<FinishedAttempt[]>([])
  const [fullExams, setFullExams] = useState<PendingFull[]>([])
  const [discarding, setDiscarding] = useState<string | null>(null)
  const [release, setRelease] = useState<{ version: string; url: string } | null>(null)
  const [dismissed, setDismissed] = useState<string | null>(() =>
    localStorage.getItem(DISMISSED_KEY)
  )

  useEffect(() => {
    api.app
      .latestRelease()
      .then(setRelease)
      .catch(() => {})
    const unsubscribe = api.app.onUpdateAvailable(setRelease)
    api.attempts
      .inProgress()
      .then(setPending)
      .catch(() => showToast(strings.errors.load))
    api.attempts
      .list()
      .then((all) => {
        const full = pendingFull(all)
        setFullExams(full)
        // a full exam whose test was removed can only be discarded
        for (const exam of full) {
          api.content.getTest(exam.testId).catch(() => {
            setFullExams((now) => now.map((e) => (e.id === exam.id ? { ...e, missing: true } : e)))
          })
        }
        // sections of a running full exam stay out of the list until the exam is done
        const hidden = new Set(full.map((exam) => exam.id))
        const finished = all
          .filter(
            (a): a is FinishedAttempt => hasResult(a) && !(a.fullExamId && hidden.has(a.fullExamId))
          )
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        setRecent(finished.slice(0, 3))
      })
      .catch(() => showToast(strings.errors.load))
    return unsubscribe
  }, [showToast])

  return (
    <PageTransition>
      <h1 className={styles.greeting}>{t.greeting}</h1>

      {release && release.version !== dismissed && (
        <div className={styles.banner}>
          <strong>{t.updateAvailable(release.version)}</strong>
          <div className={styles.actions}>
            <Button
              variant="primary"
              onClick={() => api.app.openExternal(release.url).catch(() => {})}
            >
              {t.download}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                localStorage.setItem(DISMISSED_KEY, release.version)
                setDismissed(release.version)
              }}
            >
              {t.dismiss}
            </Button>
          </div>
        </div>
      )}

      {fullExams.map((exam) => (
        <div key={exam.id} className={styles.banner}>
          <div>
            <strong>
              {exam.missing
                ? t.fullExamMissing(exam.title)
                : t.continueFullExam(exam.title, exam.next)}
            </strong>
          </div>
          <div className={styles.actions}>
            {!exam.missing && (
              <Button
                variant="primary"
                onClick={() =>
                  navigate(exam.attemptId ? `/session/${exam.attemptId}` : `/full/${exam.id}`)
                }
              >
                {t.continueFull}
              </Button>
            )}
            <Button variant="secondary" onClick={() => setDiscarding(exam.id)}>
              {strings.fullExam.discard}
            </Button>
          </div>
        </div>
      ))}

      {discarding && (
        <ConfirmDialog
          title={strings.fullExam.discardTitle}
          text={strings.fullExam.discardText}
          confirmLabel={strings.fullExam.discardYes}
          cancelLabel={strings.fullExam.discardNo}
          onConfirm={() => {
            const id = discarding
            setDiscarding(null)
            discardFullExam(id)
              .then(() => setFullExams((all) => all.filter((exam) => exam.id !== id)))
              .catch(() => showToast(strings.fullExam.discardFailed))
          }}
          onCancel={() => setDiscarding(null)}
        />
      )}

      {pending && !pending.fullExamId && (
        <div className={styles.banner}>
          <div>
            <strong>{t.resumeTitle}</strong>
            <div className={styles.bannerTitle}>{pending.testTitle}</div>
          </div>
          <Button variant="primary" onClick={() => navigate(`/session/${pending.id}`)}>
            {t.resume}
          </Button>
        </div>
      )}

      <div className={styles.cards}>
        <Card to="/library?section=reading" title={t.reading} hint={t.readingHint} />
        <Card to="/library?section=listening" title={t.listening} hint={t.listeningHint} />
        <Card to="/library?section=writing" title={t.writing} hint={t.writingHint} />
      </div>

      {recent.length > 0 && (
        <section>
          <div className={styles.sectionHead}>
            <h2 className={styles.sectionTitle}>{t.recent}</h2>
            <Link to="/history" className={styles.seeAll}>
              {t.seeAll}
            </Link>
          </div>
          <ul className={styles.recent}>
            {recent.map((attempt) => (
              <li key={attempt.id} className={styles.row}>
                <span className={styles.rowTitle}>{attempt.testTitle}</span>
                <span className={styles.meta}>
                  {sectionNames[attempt.section]} · {attempt.mode === 'exam' ? t.exam : t.practice}
                </span>
                <span className={styles.score}>{scoreLabel(attempt)}</span>
                <span className={styles.meta}>
                  {new Date(attempt.updatedAt).toLocaleDateString('az-AZ')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </PageTransition>
  )
}
