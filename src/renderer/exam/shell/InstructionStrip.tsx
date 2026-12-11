import styles from './shell.module.css'

type Props = { part: number; first: number; last: number }

export function InstructionStrip({ part, first, last }: Props): React.JSX.Element {
  return (
    <div className={styles.strip}>
      <strong>Part {part}</strong>{' '}
      <span>
        Read the text and answer questions {first}–{last}.
      </span>
    </div>
  )
}
