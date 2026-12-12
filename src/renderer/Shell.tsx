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

export function Root(): React.JSX.Element {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <Outlet />
      </ToastProvider>
    </MotionConfig>
  )
}
