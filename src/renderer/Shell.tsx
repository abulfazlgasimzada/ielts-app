import { motion, MotionConfig } from 'motion/react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { springs } from './motion/springs'
import { strings } from './strings'
import { ToastProvider } from './components/Toast'
import icon from './assets/icon-small.svg'
import styles from './Shell.module.css'

const links = [
  { to: '/', label: strings.nav.home, end: true },
  { to: '/library', label: strings.nav.library, end: false },
  { to: '/history', label: strings.nav.history, end: false },
  { to: '/settings', label: strings.nav.settings, end: false }
]

export function Shell(): React.JSX.Element {
  const { pathname } = useLocation()
  return (
    <div className={styles.shell}>
      <div className={styles.dragStrip} />
      <nav className={styles.sidebar}>
        <div className={styles.brand}>
          <img src={icon} alt="" width={22} height={22} />
          <span>{strings.appName}</span>
        </div>
        {links.map((link) => (
          <NavLink key={link.to} to={link.to} end={link.end} className={styles.link}>
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="nav-indicator"
                    className={styles.indicator}
                    transition={springs.snappy}
                  />
                )}
                <span className={styles.label}>{link.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <main className={styles.content} key={pathname.split('/')[1]}>
        <Outlet />
      </main>
    </div>
  )
}

// Windows has no native title bar (titleBarStyle 'hidden'), so one transparent strip along the top
// of every screen makes the window movable. Controls stay clickable via the no-drag rule in
// global.css. macOS and Linux keep their own chrome and get no strip.
export function WindowDragStrip(): React.JSX.Element | null {
  if (document.documentElement.dataset.platform !== 'win32') return null
  return <div className={styles.windowDrag} data-testid="window-drag-strip" aria-hidden="true" />
}

export function Root(): React.JSX.Element {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <WindowDragStrip />
        <Outlet />
      </ToastProvider>
    </MotionConfig>
  )
}
