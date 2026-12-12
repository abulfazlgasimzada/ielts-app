import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { PageTransition } from '../../components/PageTransition'
import { Spinner } from '../../components/Spinner'
import { useToast } from '../../components/toastContext'
import { strings } from '../../strings'
import type { AttemptSummary } from '../../../shared/attempts'
import { formatBand } from './formatBand'
import { writingScoreLabel } from './writingLabel'
import styles from './ResultsList.module.css'

const t = strings.results

type Finished = AttemptSummary & { result: NonNullable<AttemptSummary['result']> }

function isFinished(attempt: AttemptSummary): attempt is Finished {
  return attempt.result !== null
}

function scoreLabel(attempt: Finished): string {
  if (attempt.section === 'writing') return writingScoreLabel(attempt)
  const { result } = attempt
  return result.band === null
    ? `${result.raw} / ${result.total}`
    : `${t.band} ${formatBand(result.band)}`
}

export function ResultsList(): React.JSX.Element {
  const showToast = useToast()
  const [attempts, setAttempts] = useState<Finished[] | null>(null)

  useEffect(() => {
    api.attempts
      .list()
      .then((all) =>
        setAttempts(all.filter(isFinished).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)))
      )
      .catch(() => {
        setAttempts([])
        showToast(strings.errors.load)
      })
  }, [showToast])

  if (!attempts) return <Spinner />

  return (
    <PageTransition>
      <h1 className={styles.title}>{t.title}</h1>
      {attempts.length === 0 ? (
        <p className={styles.empty}>{t.empty}</p>
      ) : (
        <ul className={styles.list}>
          {attempts.map((attempt) => (
            <li key={attempt.id}>
              <Link to={`/results/${attempt.id}`} className={styles.row}>
                <span className={styles.name}>{attempt.testTitle}</span>
                <span className={styles.meta}>
                  {strings.sections[attempt.section]} ·{' '}
                  {attempt.mode === 'exam' ? strings.home.exam : strings.home.practice}
                </span>
                <span className={styles.score}>{scoreLabel(attempt)}</span>
                <span className={styles.meta}>
                  {new Date(attempt.updatedAt).toLocaleDateString('az-AZ')}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PageTransition>
  )
}
