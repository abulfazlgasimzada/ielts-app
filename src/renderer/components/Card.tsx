import { motion } from 'motion/react'
import { Link } from 'react-router-dom'
import { springs } from '../motion/springs'
import styles from './Card.module.css'

type Props = {
  title: string
  hint: string
  badge?: string
} & ({ to: string; disabled?: false } | { to?: undefined; disabled: true })

export function Card({ to, title, hint, badge, disabled }: Props): React.JSX.Element {
  const body = (
    <>
      <h3 className={styles.title}>{title}</h3>
      <p className={styles.hint}>{hint}</p>
      {badge && <span className={styles.badge}>{badge}</span>}
    </>
  )

  if (disabled) {
    return (
      <div className={`${styles.card} ${styles.disabled}`} aria-disabled="true">
        {body}
      </div>
    )
  }

  return (
    <motion.div whileHover={{ y: -2 }} transition={springs.snappy}>
      <Link to={to} className={styles.card}>
        {body}
      </Link>
    </motion.div>
  )
}
