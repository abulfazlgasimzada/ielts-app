import { motion } from 'motion/react'
import { springs } from '../motion/springs'

export function PageTransition({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={springs.page}
    >
      {children}
    </motion.div>
  )
}
