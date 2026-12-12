import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { api } from '../../api'
import { Button } from '../../components/Button'
import { Spinner } from '../../components/Spinner'
import { springs } from '../../motion/springs'
import { strings } from '../../strings'
import type { Attempt } from '../../../shared/attempts'
import type { Block, Test, WritingTask } from '../../../shared/content/schema'
import {
  countEssayWords,
  taskBand,
  writingBand,
  type CriterionGrade,
  type WritingGrade
} from '../../../shared/writing'
import { formatBand } from './formatBand'
import styles from './WritingResults.module.css'

const t = strings.writingResults

type Props = { attempt: Attempt; test: Test }
type Grades = Partial<Record<'1' | '2', WritingGrade>>
type GradeFailure = keyof typeof t.errors

const criteria: { key: 'taskResponse' | 'coherence' | 'lexical' | 'grammar'; label: string }[] = [
  { key: 'taskResponse', label: t.criteria.taskResponse },
  { key: 'coherence', label: t.criteria.coherence },
  { key: 'lexical', label: t.criteria.lexical },
  { key: 'grammar', label: t.criteria.grammar }
]

function Blocks({ blocks, testId }: { blocks: Block[]; testId: string }): React.JSX.Element {
  return (
    <>
      {blocks.map((block) => {
        if (block.type === 'image') {
          return (
            <img
              key={block.id}
              className={styles.image}
              src={`ielts-content://test/${testId}/${encodeURI(block.src)}`}
              alt={block.alt}
            />
          )
        }
        if (block.type === 'heading') return <h4 key={block.id}>{block.text}</h4>
        return (
          <p key={block.id}>
            {block.label && <strong>{block.label} </strong>}
            {block.text}
          </p>
        )
      })}
    </>
  )
}

type TaskProps = {
  task: WritingTask
  attempt: Attempt
  testId: string
  grade: WritingGrade | undefined
  onGraded: (task: 1 | 2, grade: WritingGrade) => void
}

function TaskResult({ task, attempt, testId, grade, onGraded }: TaskProps): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<GradeFailure | null>(null)
  const [showSample, setShowSample] = useState(false)
  const inFlight = useRef(false)
  const mounted = useRef(true)
  const essay = attempt.session.responses[task.number] ?? ''
  const words = countEssayWords(essay)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  async function runGrade(): Promise<void> {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setFailure(null)
    try {
      const result = await api.gemini.grade(attempt.id, task.number)
      if (!mounted.current) return
      if (result.ok) onGraded(task.number, result.grade)
      else setFailure(result.error)
    } catch {
      if (mounted.current) setFailure('bad-response')
    } finally {
      inFlight.current = false
      if (mounted.current) setBusy(false)
    }
  }

  return (
    <section className={styles.panel}>
      <h2 className={styles.heading}>{t.task(task.number)}</h2>
      <div className={styles.prompt}>
        <Blocks blocks={task.prompt} testId={testId} />
      </div>
      <h3 className={styles.meta}>{t.yourAnswer}</h3>
      {essay ? (
        <div className={styles.essay}>{essay}</div>
      ) : (
        <p className={styles.meta}>{t.noAnswer}</p>
      )}
      <div className={styles.count}>
        <span>{t.words(words)}</span>
        {words < task.minWords && (
          <span className={styles.warning}>{t.underMin(task.minWords)}</span>
        )}
      </div>

      {grade ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={springs.gentle}
        >
          <ul className={styles.criteria}>
            {criteria.map(({ key, label }) => {
              const c: CriterionGrade = grade[key]
              return (
                <li key={key}>
                  <div className={styles.criterionHead}>
                    <span>{label}</span>
                    <span>{formatBand(c.band)}</span>
                  </div>
                  <p className={styles.comment}>{c.comment}</p>
                </li>
              )
            })}
          </ul>
          <p className={styles.taskBand}>{`${t.taskBand} ${formatBand(taskBand(grade))}`}</p>
          {grade.strengths.length > 0 && (
            <>
              <h3>{t.strengths}</h3>
              <ul className={styles.list}>
                {grade.strengths.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </>
          )}
          {grade.improvements.length > 0 && (
            <>
              <h3>{t.improvements}</h3>
              <ul className={styles.list}>
                {grade.improvements.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </>
          )}
          <p className={styles.meta}>{t.gradedBy(grade.model)}</p>
        </motion.div>
      ) : (
        <div>
          {failure && (
            <p role="alert" className={styles.error}>
              {t.errors[failure]}{' '}
              {failure === 'no-key' && <Link to="/settings">{t.openSettings}</Link>}
            </p>
          )}
          <Button
            variant="primary"
            disabled={busy}
            onClick={() => {
              void runGrade()
            }}
          >
            {failure && failure !== 'no-key' ? t.tryAgain : t.grade}
          </Button>
          {busy && (
            <div className={styles.status} role="status">
              <Spinner />
              <span>{t.grading}</span>
            </div>
          )}
        </div>
      )}

      {task.sampleAnswer && (
        <div className={styles.sampleToggle}>
          <Button variant="secondary" onClick={() => setShowSample((v) => !v)}>
            {showSample ? t.hideSample : t.showSample}
          </Button>
          <AnimatePresence initial={false}>
            {showSample && (
              <motion.div
                className={styles.sample}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={springs.gentle}
              >
                <h3>{t.sampleAnswer}</h3>
                <Blocks blocks={task.sampleAnswer} testId={testId} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </section>
  )
}

export function WritingResults({ attempt, test }: Props): React.JSX.Element {
  const [grades, setGrades] = useState<Grades>(attempt.grades ?? {})
  const tasks = (test.writing?.tasks ?? []).filter((task) =>
    attempt.session.partIds.includes(task.id)
  )
  const band = writingBand(grades['1'], grades['2'])

  function handleGraded(task: 1 | 2, grade: WritingGrade): void {
    setGrades((current) => ({ ...current, [String(task)]: grade }))
  }

  return (
    <>
      <section className={styles.hero}>
        {band === null ? (
          <span className={styles.meta}>{t.gradeBoth}</span>
        ) : (
          <span className={styles.bigBand}>{`${t.writingBand} ${formatBand(band)}`}</span>
        )}
      </section>
      {tasks.map((task) => (
        <TaskResult
          key={task.id}
          task={task}
          attempt={attempt}
          testId={test.id}
          grade={grades[String(task.number) as '1' | '2']}
          onGraded={handleGraded}
        />
      ))}
    </>
  )
}
