import type { Section } from '../../../shared/content/parts'
import { strings } from '../../strings'
import styles from './shell.module.css'

type Props = { part: number; first: number; last: number; section?: Section }

export function InstructionStrip({
  part,
  first,
  last,
  section = 'reading'
}: Props): React.JSX.Element {
  const task =
    section === 'listening' ? strings.listening.instruction : 'Read the text and answer questions'
  return (
    <div className={styles.strip}>
      <strong>Part {part}</strong>{' '}
      <span>
        {task} {first}–{last}.
      </span>
    </div>
  )
}
