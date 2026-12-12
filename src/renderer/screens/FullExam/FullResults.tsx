import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { api } from '../../api'
import { PageTransition } from '../../components/PageTransition'
import { Spinner } from '../../components/Spinner'
import { useToast } from '../../components/toastContext'
import { strings } from '../../strings'
import type { AttemptSummary } from '../../../shared/attempts'
import type { Section } from '../../../shared/content/parts'
import { attemptBand } from '../../../shared/history'
import { fullExamAttempts, fullExamStage, overallBand } from '../../../shared/fullExam'
import { BandNumber } from '../Results/bandNumber'
import { formatBand } from '../Results/formatBand'
import styles from './FullResults.module.css'

const t = strings.fullExam
const ORDER: Section[] = ['listening', 'reading', 'writing']

export function FullResults(): React.JSX.Element {
  const { fullExamId = '' } = useParams()
  const showToast = useToast()
  const [list, setList] = useState<AttemptSummary[] | null>(null)

  useEffect(() => {
    api.attempts
      .list()
      .then(setList)
      .catch(() => {
        setList([])
        showToast(strings.errors.load)
      })
  }, [showToast])

  if (!list) return <Spinner />
  const attempts = fullExamAttempts(list, fullExamId)
  const { stage } = fullExamStage(attempts)
  if (stage !== 'done') return <Navigate to={`/full/${fullExamId}`} replace />

  const bands = ORDER.map((section) => {
    const attempt = attempts[section]
    return attempt ? attemptBand(attempt) : null
  })
  const overall = overallBand(bands[0], bands[1], bands[2])

  return (
    <PageTransition>
      <h1 className={styles.title}>{attempts.listening?.testTitle}</h1>
      <p className={styles.sub}>{t.resultsTitle}</p>

      <section className={styles.hero}>
        {overall === null ? (
          <p className={styles.gradeHint}>{t.gradeToSee}</p>
        ) : (
          <>
            <BandNumber band={overall} className={styles.score} />
            <span className={styles.caption}>{t.overallLabel}</span>
          </>
        )}
      </section>

      <ul className={styles.rows}>
        {ORDER.map((section, i) => {
          const attempt = attempts[section]
          if (!attempt) return null
          const band = bands[i]
          return (
            <li key={section} className={styles.row}>
              <span className={styles.name}>{strings.sections[section]}</span>
              <span className={styles.band}>
                {band !== null ? (
                  `${t.sectionBand} ${formatBand(band)}`
                ) : section === 'writing' ? (
                  <Link to={`/results/${attempt.id}`} className={styles.gradeLink}>
                    {t.gradeWriting}
                  </Link>
                ) : (
                  t.notGraded
                )}
              </span>
              <Link to={`/results/${attempt.id}`} className={styles.details}>
                {t.detailsLink}
                <span className={styles.hidden}> · {strings.sections[section]}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </PageTransition>
  )
}
