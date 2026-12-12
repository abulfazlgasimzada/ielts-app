import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { springs } from './motion/springs'
import { strings } from './strings'
import styles from './Splash.module.css'

export const SPLASH_MIN_MS = 1200
export const SPLASH_MAX_MS = 3000
const REDUCED_MS = 200

type Props = {
  /** Resolves when the first data is in. The splash leaves once this is done and the intro has played. */
  load: () => Promise<unknown>
  minMs?: number
  maxMs?: number
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false
}

// The dial from the app icon, drawn in SVG so the arc and needle can animate.
// pathLength="1" lets the red arc use a plain 0..1 dashoffset.
function Dial({ reduced }: { reduced: boolean }): React.JSX.Element {
  const sweep = { duration: 0.65, ease: [0.22, 1, 0.36, 1] as const, delay: 0.1 }
  return (
    <svg
      viewBox="0 0 1024 1024"
      width={120}
      height={120}
      aria-hidden="true"
      className={styles.dial}
    >
      <rect x="64" y="64" width="896" height="896" rx="210" fill="#1a1817" />
      <path
        d="M212 556 A300 300 0 0 1 812 556"
        fill="none"
        stroke="#3d3735"
        strokeWidth="96"
        strokeLinecap="round"
      />
      <motion.path
        d="M212 556 A300 300 0 0 1 754.7 379.7"
        fill="none"
        stroke="#c8102e"
        strokeWidth="96"
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray="1 1"
        initial={reduced ? false : { strokeDashoffset: 1, opacity: 0 }}
        animate={{ strokeDashoffset: 0, opacity: 1 }}
        transition={
          reduced ? { duration: 0 } : { ...sweep, opacity: { duration: 0.1, delay: 0.1 } }
        }
      />
      {/* The mirrored invisible line centres the group on the hub, so the needle turns around it. */}
      <motion.g
        initial={reduced ? false : { rotate: -144 }}
        animate={{ rotate: 0 }}
        transition={reduced ? { duration: 0 } : { ...springs.needle, delay: 0.1 }}
      >
        <line
          x1="512"
          y1="556"
          x2="690"
          y2="427"
          stroke="#fff"
          strokeWidth="44"
          strokeLinecap="round"
        />
        <line x1="512" y1="556" x2="334" y2="685" stroke="transparent" strokeWidth="1" />
      </motion.g>
      <circle cx="512" cy="556" r="56" fill="#fff" />
      <text
        x="512"
        y="826"
        textAnchor="middle"
        fontFamily="-apple-system, BlinkMacSystemFont, Inter, Segoe UI, sans-serif"
        fontWeight="800"
        fontSize="210"
        fill="#fff"
      >
        9
      </text>
    </svg>
  )
}

export function Splash({
  load,
  minMs = SPLASH_MIN_MS,
  maxMs = SPLASH_MAX_MS
}: Props): React.JSX.Element {
  const [reduced] = useState(prefersReducedMotion)
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    let loaded = false
    let minDone = false
    let closed = false
    const close = (): void => {
      if (closed) return
      closed = true
      setVisible(false)
    }
    const check = (): void => {
      if (loaded && minDone) close()
    }
    const minTimer = setTimeout(
      () => {
        minDone = true
        check()
      },
      reduced ? Math.min(REDUCED_MS, minMs) : minMs
    )
    const maxTimer = setTimeout(close, maxMs)
    load()
      .catch(() => undefined)
      .then(() => {
        loaded = true
        check()
      })
    return () => {
      clearTimeout(minTimer)
      clearTimeout(maxTimer)
    }
    // The splash decides once, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const text = (delay: number): object =>
    reduced
      ? {}
      : {
          initial: { opacity: 0, y: 6 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.4, ease: 'easeOut', delay }
        }

  return (
    <AnimatePresence
      onExitComplete={() => {
        document.documentElement.dataset.splash = 'done'
      }}
    >
      {visible && (
        <motion.div
          key="splash"
          className={styles.splash}
          data-testid="splash"
          role="status"
          aria-label={strings.appName}
          initial={reduced ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          exit={{
            opacity: 0,
            pointerEvents: 'none',
            transition: { duration: reduced ? 0.2 : 0.35, ease: 'easeInOut' }
          }}
          transition={{ duration: 0.2 }}
        >
          <motion.div
            className={styles.icon}
            initial={reduced ? false : { opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
          >
            <Dial reduced={reduced} />
          </motion.div>
          <motion.h1 className={styles.name} {...text(0.65)}>
            {strings.appName}
          </motion.h1>
          <motion.p className={styles.tagline} {...text(0.8)}>
            {strings.tagline}
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
