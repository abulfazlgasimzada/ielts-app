import { PageTransition } from '../../components/PageTransition'

export function Placeholder({ title }: { title: string }): React.JSX.Element {
  return (
    <PageTransition>
      <h1>{title}</h1>
    </PageTransition>
  )
}
