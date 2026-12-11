import { memo } from 'react'
import type { Test } from '../../../shared/content/schema'
import { passageNumbers } from '../../../shared/content/validate'
import type { SessionAction, SessionState } from '../../../shared/exam/session'
import { allQuestionNumbers, partNumber, selectedPassages } from '../numbers'
import { revealQuestion } from '../reveal'
import styles from './shell.module.css'

type Props = {
  test: Test
  state: SessionState
  dispatch: (action: SessionAction) => void
  onSubmit: () => void
  onFinish: () => void
}

function BottomNavView({ test, state, dispatch, onSubmit, onFinish }: Props): React.JSX.Element {
  const passages = selectedPassages(test, state)
  const order = allQuestionNumbers(test, state)
  const current = state.currentQuestion
  const position = current === null ? -1 : order.indexOf(current)
  const currentPassage = passages[state.currentPassageIndex]
  const practice = state.mode === 'practice'

  function goTo(n: number): void {
    dispatch({ type: 'goToQuestion', number: n })
    revealQuestion(n)
  }

  function step(offset: number): void {
    const target = order[position + offset]
    if (target !== undefined) goTo(target)
  }

  return (
    <nav className={styles.bottomNav} aria-label="Questions">
      <div className={styles.parts}>
        {passages.map((passage, index) => {
          const numbers = passageNumbers(passage)
          const part = partNumber(test, passage)
          if (index !== state.currentPassageIndex) {
            const answered = numbers.filter((n) => state.responses[n] !== undefined).length
            return (
              <button
                key={passage.id}
                type="button"
                className={styles.partButton}
                onClick={() => dispatch({ type: 'goToPassage', index })}
              >
                {`Part ${part}   ${answered} of ${numbers.length}`}
              </button>
            )
          }
          return (
            <div key={passage.id} className={styles.partOpen}>
              <span className={styles.partLabel}>Part {part}</span>
              {numbers.map((n) => {
                const flagged = state.flagged.includes(n)
                const classes = [
                  styles.number,
                  state.responses[n] !== undefined ? styles.answered : '',
                  n === current ? styles.currentNumber : ''
                ]
                return (
                  <button
                    key={n}
                    type="button"
                    className={classes.join(' ')}
                    aria-label={flagged ? `Question ${n}, marked for review` : `Question ${n}`}
                    aria-current={n === current ? 'true' : undefined}
                    onClick={() => goTo(n)}
                  >
                    {n}
                    {flagged && <span aria-hidden="true" className={styles.flag} />}
                  </button>
                )
              })}
            </div>
          )
        })}
      </div>
      <div className={styles.navActions}>
        <label className={styles.review}>
          <input
            type="checkbox"
            checked={current !== null && state.flagged.includes(current)}
            disabled={current === null}
            onChange={() => current !== null && dispatch({ type: 'toggleFlag', number: current })}
          />
          Review
        </label>
        <button
          type="button"
          className={styles.arrow}
          aria-label="Previous question"
          disabled={position <= 0}
          onClick={() => step(-1)}
        >
          ←
        </button>
        <button
          type="button"
          className={styles.arrow}
          aria-label="Next question"
          disabled={position === -1 || position >= order.length - 1}
          onClick={() => step(1)}
        >
          →
        </button>
        {practice ? (
          <>
            <button
              type="button"
              className={styles.textButton}
              disabled={!currentPassage || state.checkedPassageIds.includes(currentPassage.id)}
              onClick={() =>
                currentPassage && dispatch({ type: 'checkPassage', passageId: currentPassage.id })
              }
            >
              Check answers
            </button>
            <button type="button" className={styles.submit} onClick={onFinish}>
              Finish
            </button>
          </>
        ) : (
          <button type="button" className={styles.submit} aria-label="Submit" onClick={onSubmit}>
            <span aria-hidden="true">✓</span>
          </button>
        )}
      </div>
    </nav>
  )
}

export const BottomNav = memo(BottomNavView)
