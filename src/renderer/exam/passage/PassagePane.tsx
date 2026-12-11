import { memo } from 'react'
import type { Passage } from '../../../shared/content/schema'

function PassagePaneView({ passage }: { passage: Passage }): React.JSX.Element {
  return (
    <article>
      <h2>{passage.title}</h2>
      {passage.blocks.map((block) => {
        if (block.type === 'paragraph') return <p key={block.id}>{block.text}</p>
        if (block.type === 'heading') return <h3 key={block.id}>{block.text}</h3>
        return null
      })}
    </article>
  )
}

export const PassagePane = memo(PassagePaneView)
