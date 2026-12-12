import type { Section } from '../../../shared/content/parts'
import { strings } from '../../strings'
import styles from './shell.module.css'

type Props = {
  part: number
  first: number
  last: number
  section?: Section
  writing?: { minutes: number; minWords: number }
}

export function InstructionStrip({
  part,
  first,
  last,
  section = 'reading',
  writing
}: Props): React.JSX.Element {
  if (writing) {
    return (
      <div className={styles.strip}>
        <strong>Part {part}</strong>{' '}
        <span>
          You should spend about {writing.minutes} minutes on this task. Write at least{' '}
          {writing.minWords} words.
        </span>
      </div>
    )
  }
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
