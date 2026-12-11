import { strings } from '../strings'
import styles from './Spinner.module.css'

export function Spinner(): React.JSX.Element {
  return <span className={styles.spinner} role="status" aria-label={strings.loading} />
}
