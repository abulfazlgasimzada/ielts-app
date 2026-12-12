import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { BandChart } from '../../components/BandChart'
import { PageTransition } from '../../components/PageTransition'
import { Segmented } from '../../components/Segmented'
import { Spinner } from '../../components/Spinner'
import { useToast } from '../../components/toastContext'
import { strings } from '../../strings'
import type { AttemptSummary } from '../../../shared/attempts'
import type { Section } from '../../../shared/content/parts'
import { overallBand, pendingFullExams } from '../../../shared/fullExam'
import { attemptBand, bandSeries, sectionStats } from '../../../shared/history'
import { formatBand } from '../Results/formatBand'
import { writingScoreLabel } from '../Results/writingLabel'
import { wrongAnswers, type WrongAnswer } from './wrongAnswers'
import styles from './History.module.css'

const t = strings.history

type Finished = AttemptSummary & { result: NonNullable<AttemptSummary['result']> }
type Filter = 'all' | Section

type Row =
  | { kind: 'attempt'; key: string; date: string; attempt: Finished }
  | { kind: 'full'; key: string; date: string; id: string; title: string; attempts: Finished[] }

const SECTIONS: Section[] = ['reading', 'listening', 'writing']
const MISTAKE_ATTEMPTS = 10
const MISTAKE_LIMIT = 20

function isFinished(a: AttemptSummary): a is Finished {
  return a.result !== null
}

function scoreLabel(a: Finished): string {
  if (a.section === 'writing') return writingScoreLabel(a)
  if (a.result.band !== null) return `${strings.results.band} ${formatBand(a.result.band)}`
  return a.mode === 'practice' && a.result.total === 0
    ? t.practice
    : `${a.result.raw} / ${a.result.total}`
}

function buildRows(attempts: Finished[]): Row[] {
  const rows: Row[] = []
  const groups = new Map<string, Finished[]>()
  for (const a of attempts) {
    if (!a.fullExamId) {
      rows.push({ kind: 'attempt', key: a.id, date: a.updatedAt, attempt: a })
      continue
    }
    groups.set(a.fullExamId, [...(groups.get(a.fullExamId) ?? []), a])
  }
  for (const [id, group] of groups) {
    const date =
      group
        .map((a) => a.updatedAt)
        .sort()
        .at(-1) ?? ''
    rows.push({
      kind: 'full',
      key: `full-${id}`,
      date,
      id,
      title: group[0].testTitle,
      attempts: group
    })
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date))
}

function fullScore(attempts: Finished[]): string {
  const band = (s: Section): number | null => {
    const a = attempts.find((x) => x.section === s)
    return a ? attemptBand(a) : null
  }
  const overall = overallBand(band('listening'), band('reading'), band('writing'))
  return overall === null ? t.notGraded : t.overall(formatBand(overall))
}

export function History(): React.JSX.Element {
  const showToast = useToast()
  const [attempts, setAttempts] = useState<Finished[] | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [mistakes, setMistakes] = useState<WrongAnswer[]>([])
  const [mistakesReady, setMistakesReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    api.attempts
      .list()
      .then((all) => {
        // Sections of a full exam that is still running stay hidden until it is done.
        const hidden = new Set(pendingFullExams(all))
        const shown = all.filter(
          (a) => isFinished(a) && !(a.fullExamId && hidden.has(a.fullExamId))
        )
        if (!cancelled) setAttempts(shown as Finished[])
      })
      .catch(() => {
        if (cancelled) return
        setAttempts([])
        showToast(strings.errors.load)
      })
    return () => {
      cancelled = true
    }
  }, [showToast])

  useEffect(() => {
    if (!attempts) return
    let cancelled = false
    const recent = attempts
      .filter((a) => a.section !== 'writing')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, MISTAKE_ATTEMPTS)
    Promise.all(
      recent.map(async (summary): Promise<WrongAnswer[]> => {
        try {
          const attempt = await api.attempts.get(summary.id)
          if (!attempt) return []
          const test = await api.content.getTest(attempt.testId)
          return wrongAnswers(attempt, test)
        } catch {
          return []
        }
      })
    ).then((lists) => {
      if (cancelled) return
      setMistakes(lists.flat().slice(0, MISTAKE_LIMIT))
      setMistakesReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [attempts])

  const series = useMemo(() => bandSeries(attempts ?? []), [attempts])
  const stats = useMemo(() => sectionStats(attempts ?? []), [attempts])
  const shown = useMemo(
    () => (attempts ?? []).filter((a) => filter === 'all' || a.section === filter),
    [attempts, filter]
  )
  const rows = useMemo(() => buildRows(shown), [shown])

  if (!attempts) return <Spinner />

  if (attempts.length === 0) {
    return (
      <PageTransition>
        <h1 className={styles.title}>{t.title}</h1>
        <p className={styles.empty}>{t.empty}</p>
      </PageTransition>
    )
  }

  const chartSections = filter === 'all' ? SECTIONS : [filter]

  return (
    <PageTransition>
      <h1 className={styles.title}>{t.title}</h1>

      <ul className={styles.stats} aria-label={t.summary}>
        {SECTIONS.map((s) => (
          <li key={s} className={styles.stat}>
            <h2 className={styles.statName} style={{ color: `var(--series-${s})` }}>
              {strings.sections[s]}
            </h2>
            <span className={styles.meta}>{t.attempts(stats[s].attempts)}</span>
            {stats[s].best === null ? (
              <span className={styles.meta}>{t.noBand}</span>
            ) : (
              <>
                <span>{t.latest(formatBand(stats[s].latest ?? 0))}</span>
                <span>{t.best(formatBand(stats[s].best))}</span>
              </>
            )}
          </li>
        ))}
      </ul>

      <div className={styles.filter}>
        <Segmented<Filter>
          label={t.filter}
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: t.all },
            ...SECTIONS.map((s) => ({ value: s, label: strings.sections[s] }))
          ]}
        />
      </div>

      <section className={styles.chart}>
        <BandChart series={series} sections={chartSections} />
      </section>

      <h2 className={styles.heading}>{t.attemptsList}</h2>
      {rows.length === 0 ? (
        <p className={styles.empty}>{t.empty}</p>
      ) : (
        <ul className={styles.list}>
          {rows.map((row) =>
            row.kind === 'attempt' ? (
              <li key={row.key}>
                <Link to={`/results/${row.attempt.id}`} className={styles.row}>
                  <span className={styles.name}>{row.attempt.testTitle}</span>
                  <span className={styles.meta}>
                    {strings.sections[row.attempt.section]} ·{' '}
                    {row.attempt.mode === 'exam' ? strings.home.exam : strings.home.practice}
                  </span>
                  <span className={styles.score}>{scoreLabel(row.attempt)}</span>
                  <span className={styles.meta}>
                    {new Date(row.date).toLocaleDateString('az-AZ')}
                  </span>
                </Link>
              </li>
            ) : (
              <li key={row.key}>
                <Link to={`/full/${row.id}/results`} className={styles.row}>
                  <span className={styles.name}>{t.fullExam(row.title)}</span>
                  <span className={styles.meta}>
                    {row.attempts.map((a) => strings.sections[a.section]).join(', ')}
                  </span>
                  <span className={styles.score}>{fullScore(row.attempts)}</span>
                  <span className={styles.meta}>
                    {new Date(row.date).toLocaleDateString('az-AZ')}
                  </span>
                </Link>
              </li>
            )
          )}
        </ul>
      )}

      {mistakesReady && (
        <section className={styles.mistakes}>
          <h2 className={styles.heading}>{t.mistakesTitle}</h2>
          {mistakes.length === 0 ? (
            <p className={styles.empty}>{t.noMistakes}</p>
          ) : (
            <>
              <p className={styles.meta}>{t.mistakesHint}</p>
              <ul className={styles.list}>
                {mistakes.map((m) => (
                  <li key={`${m.attemptId}-${m.number}`}>
                    <Link to={`/results/${m.attemptId}`} className={styles.mistake}>
                      <span className={styles.name}>{t.question(m.number)}</span>
                      <span>
                        {t.yourAnswer}: {m.given ?? '—'}
                      </span>
                      <span>
                        {t.correctAnswer}: {m.expected}
                      </span>
                      <span className={styles.meta}>{m.testTitle}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </PageTransition>
  )
}
