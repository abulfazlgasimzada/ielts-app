import { DraftInput } from './DraftInput'
import { explanationFor } from './explanations'
import { GapText } from './GapText'
import { ReviewNote } from './ReviewNote'
import type { GroupProps } from './types'
import styles from './questions.module.css'

export function GapFill({
  group,
  responses,
  onAnswer,
  review,
  locked
}: GroupProps<'gap-fill'>): React.JSX.Element {
  function renderGap(n: number): React.ReactNode {
    const result = review?.[n]
    return (
      <span id={`q-${n}`} className={styles.gap}>
        <DraftInput
          number={n}
          value={responses[n]}
          disabled={locked || review !== undefined}
          onAnswer={onAnswer}
          className={styles.gapInput}
          width="14ch"
        />
        {result && <ReviewNote result={result} explanation={explanationFor(group, n)} />}
      </span>
    )
  }

  return (
    <div className={styles.gapFill}>
      {group.title && <h4>{group.title}</h4>}
      {group.layout === 'table' ? (
        <table className={styles.table}>
          <tbody>
            {(group.table ?? []).map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c}>
                    <GapText text={cell} renderGap={renderGap} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        (group.lines ?? []).map((line, i) => (
          <p key={i} className={styles.line}>
            <GapText text={line} renderGap={renderGap} />
          </p>
        ))
      )}
    </div>
  )
}
