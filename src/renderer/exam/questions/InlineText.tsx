const marked = /(\*\*[^*]+\*\*|\*[^*]+\*)/

export function InlineText({ text }: { text: string }): React.JSX.Element {
  return (
    <>
      {text.split(marked).map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return <strong key={i}>{part.slice(2, -2)}</strong>
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return <em key={i}>{part.slice(1, -1)}</em>
        }
        return part
      })}
    </>
  )
}
