import { InlineText } from './InlineText'

const placeholder = /\{\{(\d+)\}\}/

export function GapText({
  text,
  renderGap
}: {
  text: string
  renderGap: (n: number) => React.ReactNode
}): React.JSX.Element {
  return (
    <>
      {text
        .split(placeholder)
        .map((part, i) =>
          i % 2 === 1 ? (
            <span key={i}>{renderGap(Number(part))}</span>
          ) : (
            <InlineText key={i} text={part} />
          )
        )}
    </>
  )
}
