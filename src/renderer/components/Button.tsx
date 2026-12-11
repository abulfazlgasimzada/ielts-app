import { motion, type HTMLMotionProps } from 'motion/react'
import { springs } from '../motion/springs'
import styles from './Button.module.css'

type Props = HTMLMotionProps<'button'> & {
  variant: 'primary' | 'secondary' | 'ghost'
  size?: 's' | 'm' | 'l'
}

export function Button({ variant, size = 'm', className, ...rest }: Props): React.JSX.Element {
  const classes = [styles.button, styles[variant], styles[size], className].filter(Boolean)
  return (
    <motion.button
      type="button"
      className={classes.join(' ')}
      whileTap={rest.disabled ? undefined : { scale: 0.97 }}
      transition={springs.snappy}
      {...rest}
    />
  )
}
