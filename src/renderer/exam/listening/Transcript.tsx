import type { Block } from '../../../shared/content/schema'
import { strings } from '../../strings'
import passage from '../passage/passage.module.css'
import styles from './listening.module.css'

type Props = { blocks: Block[]; testId: string }

// Same block rendering as a reading passage, without highlights or notes.
export function Transcript({ blocks, testId }: Props): React.JSX.Element {
  return (
    <section className={`${styles.transcript} ${passage.passage}`}>
      <h2>{strings.listening.transcript}</h2>
      {blocks.map((block) => {
        if (block.type === 'image') {
          return (
            <img
              key={block.id}
              className={passage.image}
              src={`ielts-content://test/${testId}/${encodeURI(block.src)}`}
              alt={block.alt}
            />
          )
        }
        if (block.type === 'heading') return <h3 key={block.id}>{block.text}</h3>
        return (
          <p key={block.id}>
            {block.label && <strong className={passage.label}>{block.label}</strong>}
            {block.text}
          </p>
        )
      })}
    </section>
  )
}
