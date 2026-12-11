import { InlineText } from './InlineText'
import { ReviewNote } from './ReviewNote'
import type { Review } from './types'
import styles from './questions.module.css'

type Props = {
  number: number
  legend: string
  options: { key: string; label: string }[]
  value: string | undefined
  disabled: boolean
  onChange: (key: string) => void
  result?: Review[number]
  explanation?: string
}

export function RadioQuestion({
  number,
  legend,
  options,
  value,
  disabled,
  onChange,
  result,
  explanation
}: Props): React.JSX.Element {
  return (
    <fieldset id={`q-${number}`} className={styles.question}>
      <legend>
        <span className={styles.number}>{number}</span> <InlineText text={legend} />
      </legend>
      {options.map((option) => (
        <label key={option.key} className={styles.choice}>
          <input
            type="radio"
            name={`q-${number}`}
            checked={value === option.key}
            disabled={disabled}
            onChange={() => onChange(option.key)}
          />
          <span>{option.label}</span>
        </label>
      ))}
      {result && <ReviewNote result={result} explanation={explanation} />}
    </fieldset>
  )
}
