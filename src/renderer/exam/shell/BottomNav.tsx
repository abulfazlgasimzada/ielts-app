import { memo } from 'react'
import type { Test } from '../../../shared/content/schema'
import { partNumbers } from '../../../shared/content/validate'
import type { SessionAction, SessionState } from '../../../shared/exam/session'
import { allQuestionNumbers, partNumber, selectedParts } from '../numbers'
import { revealQuestion } from '../reveal'
import styles from './shell.module.css'

type Props = {
  test: Test
  state: SessionState
  dispatch: (action: SessionAction) => void
  onSubmit: () => void
  onFinish: () => void
}

function WritingNav({ test, state, dispatch, onSubmit, onFinish }: Props): React.JSX.Element {
  const parts = selectedParts(test, state)
  return (
    <nav className={styles.bottomNav} aria-label="Tasks">
      <div className={styles.parts}>
        {parts.map((item, index) => {
          const current = index === state.currentPartIndex
          return (
            <button
              key={item.id}
              type="button"
              className={`${styles.partButton} ${current ? styles.currentNumber : ''}`}
              aria-current={current ? 'true' : undefined}
              onClick={() => dispatch({ type: 'goToPart', index })}
            >
              {`Part ${partNumber(test, state.section, item)}`}
            </button>
          )
        })}
      </div>
      <div className={styles.navActions}>
        {state.mode === 'practice' ? (
          <button type="button" className={styles.submit} onClick={onFinish}>
            Finish
          </button>
        ) : (
          <button type="button" className={styles.submit} aria-label="Submit" onClick={onSubmit}>
            <span aria-hidden="true">✓</span>
          </button>
        )}
      </div>
    </nav>
  )
}

function BottomNavView(props: Props): React.JSX.Element {
  if (props.state.section === 'writing') return <WritingNav {...props} />
  return <QuestionNav {...props} />
}

function QuestionNav({ test, state, dispatch, onSubmit, onFinish }: Props): React.JSX.Element {
  const parts = selectedParts(test, state)
  const order = allQuestionNumbers(test, state)
  const current = state.currentQuestion
  const position = current === null ? -1 : order.indexOf(current)
  const currentPart = parts[state.currentPartIndex]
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
    <nav
      className={`${styles.bottomNav} ${state.section === 'listening' ? styles.listeningNav : ''}`}
      aria-label="Questions"
    >
      <div className={styles.parts}>
        {parts.map((item, index) => {
          const numbers = partNumbers(item)
          const part = partNumber(test, state.section, item)
          if (index !== state.currentPartIndex) {
            const answered = numbers.filter((n) => state.responses[n] !== undefined).length
            return (
              <button
                key={item.id}
                type="button"
                className={styles.partButton}
                onClick={() => dispatch({ type: 'goToPart', index })}
              >
                {`Part ${part}   ${answered} of ${numbers.length}`}
              </button>
            )
          }
          return (
            <div key={item.id} className={styles.partOpen}>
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
              disabled={!currentPart || state.checkedPartIds.includes(currentPart.id)}
              onClick={() => currentPart && dispatch({ type: 'checkPart', partId: currentPart.id })}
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
