import type { MutableRefObject } from 'react'
import type { WritingTask } from '../../../shared/content/schema'
import { countEssayWords } from '../../../shared/writing'
import { SplitPane } from '../shell/SplitPane'
import { EssayEditor } from './EssayEditor'
import passage from '../passage/passage.module.css'
import styles from './writing.module.css'

type Props = {
  task: WritingTask
  testId: string
  value: string
  onChange: (value: string) => void
  mode: 'practice' | 'exam'
  clipboard: MutableRefObject<string>
  readOnly: boolean
}

export function WritingView({
  task,
  testId,
  value,
  onChange,
  mode,
  clipboard,
  readOnly
}: Props): React.JSX.Element {
  return (
    <SplitPane
      leftLabel="Task"
      rightLabel="Your answer"
      left={
        <article className={passage.passage}>
          {task.prompt.map((block) => {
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
        </article>
      }
      right={
        <div className={styles.answer}>
          <EssayEditor
            value={value}
            onChange={onChange}
            mode={mode}
            clipboard={clipboard}
            label={`Your answer for Task ${task.number}`}
            readOnly={readOnly}
          />
          <div className={styles.count}>Words: {countEssayWords(value)}</div>
        </div>
      }
    />
  )
}
