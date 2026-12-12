import { useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api'
import { Button } from '../../components/Button'
import { PageTransition } from '../../components/PageTransition'
import { ProgressBar } from '../../components/ProgressBar'
import { Spinner } from '../../components/Spinner'
import { Toggle } from '../../components/Toggle'
import { useToast } from '../../components/toastContext'
import { strings } from '../../strings'
import type { Attempt } from '../../../shared/attempts'
import type { Test } from '../../../shared/content/schema'
import { sectionParts } from '../../../shared/content/parts'
import { fullExamAttempts, fullExamStage } from '../../../shared/fullExam'
import { groupNumbers } from '../../../shared/content/validate'
import { scoreResponses } from '../../../shared/scoring/score'
import { explanationFor } from '../../exam/questions/explanations'
import { BandNumber } from './bandNumber'
import { WritingResults } from './WritingResults'
import { QuestionRow, type Row } from './QuestionRow'
import styles from './Results.module.css'

const t = strings.results

type Loaded = { attempt: Attempt; test: Test; fullPending: boolean }

function buildRows(test: Test, attempt: Attempt): { rows: Row[]; passageScores: PassageScore[] } {
  const chosen = sectionParts(test, attempt.session.section).filter((p) =>
    attempt.session.partIds.includes(p.id)
  )
  const responses = attempt.session.responses
  const rows: Row[] = []
  const passageScores: PassageScore[] = []
  for (const passage of chosen) {
    const { raw, total, perQuestion } = scoreResponses([passage], responses)
    passageScores.push({ title: passage.title, raw, total })
    for (const group of passage.groups) {
      for (const number of groupNumbers(group)) {
        rows.push({ number, ...perQuestion[number], explanation: explanationFor(group, number) })
      }
    }
  }
  return { rows, passageScores }
}

type PassageScore = { title: string; raw: number; total: number }

export function Results(): React.JSX.Element {
  const { attemptId = '' } = useParams()
  const navigate = useNavigate()
  const showToast = useToast()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [failed, setFailed] = useState(false)
  const [onlyWrong, setOnlyWrong] = useState(false)

  useEffect(() => {
    let cancelled = false
    api.attempts
      .get(attemptId)
      .then(async (attempt) => {
        if (!attempt) throw new Error('missing attempt')
        const test = await api.content.getTest(attempt.testId)
        let fullPending = false
        if (attempt.fullExamId) {
          const all = await api.attempts.list()
          const { stage } = fullExamStage(fullExamAttempts(all, attempt.fullExamId))
          fullPending = stage !== 'done'
        }
        if (!cancelled) setLoaded({ attempt, test, fullPending })
      })
      .catch(() => {
        if (cancelled) return
        setFailed(true)
        showToast(strings.errors.load)
      })
    return () => {
      cancelled = true
    }
  }, [attemptId, showToast])

  const summary = useMemo(() => (loaded ? buildRows(loaded.test, loaded.attempt) : null), [loaded])

  if (failed) {
    return (
      <PageTransition>
        <p>{t.loadFailed}</p>
        <Button variant="secondary" onClick={() => navigate('/library')}>
          {t.backToLibrary}
        </Button>
      </PageTransition>
    )
  }
  if (!loaded || !summary) return <Spinner />

  const { attempt } = loaded
  // results of a full exam stay hidden until its last section is submitted
  if (loaded.fullPending) return <Navigate to={`/full/${attempt.fullExamId}`} replace />
  const { result } = attempt
  if (!result) return <Navigate to={`/session/${attempt.id}`} replace />

  if (attempt.section === 'writing') {
    return (
      <PageTransition>
        <h1 className={styles.title}>{attempt.testTitle}</h1>
        <p className={styles.section}>{strings.sections.writing}</p>
        <WritingResults attempt={attempt} test={loaded.test} />
        <div className={styles.actions}>
          <Button variant="primary" onClick={() => navigate(`/tests/${attempt.testId}`)}>
            {strings.writingResults.retake}
          </Button>
          <Button variant="secondary" onClick={() => navigate('/library')}>
            {t.backToLibrary}
          </Button>
        </div>
      </PageTransition>
    )
  }

  const listening = attempt.session.section === 'listening'
  const visible = onlyWrong ? summary.rows.filter((row) => !row.correct) : summary.rows

  return (
    <PageTransition>
      <h1 className={styles.title}>{attempt.testTitle}</h1>
      <p className={styles.section}>{strings.sections[attempt.section]}</p>

      <section className={styles.hero}>
        {result.band === null ? (
          <span className={styles.score}>
            {result.raw} / {result.total}
          </span>
        ) : (
          <>
            <BandNumber band={result.band} className={styles.score} />
            <span className={styles.caption}>
              {t.band} · {result.raw} / {result.total}
            </span>
          </>
        )}
      </section>

      <section className={styles.panel}>
        <h2 className={styles.heading}>{listening ? t.perPart : t.perPassage}</h2>
        <ul className={styles.passages}>
          {summary.passageScores.map((score, index) => (
            <li key={score.title + index}>
              <div className={styles.passageLine}>
                <span>
                  {listening ? t.part : t.passage} {index + 1} — {score.raw} / {score.total}
                </span>
                <span className={styles.meta}>{score.title}</span>
              </div>
              <ProgressBar value={score.total === 0 ? 0 : score.raw / score.total} />
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.panel}>
        <div className={styles.tableHead}>
          <h2 className={styles.heading}>{t.questions}</h2>
          <div className={styles.filter}>
            <span>{t.onlyWrong}</span>
            <Toggle checked={onlyWrong} onChange={setOnlyWrong} label={t.onlyWrong} />
          </div>
        </div>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{t.colNumber}</th>
              <th scope="col">{t.colYours}</th>
              <th scope="col">{t.colCorrect}</th>
              <th scope="col">
                <span className={styles.srOnly}>{t.colMark}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <QuestionRow key={row.number} row={row} />
            ))}
          </tbody>
        </table>
        {visible.length === 0 && <p className={styles.meta}>{t.noWrong}</p>}
      </section>

      <div className={styles.actions}>
        <Button variant="primary" onClick={() => navigate(`/tests/${attempt.testId}`)}>
          {t.retry}
        </Button>
        <Button variant="secondary" onClick={() => navigate('/library')}>
          {t.backToLibrary}
        </Button>
      </div>
    </PageTransition>
  )
}
