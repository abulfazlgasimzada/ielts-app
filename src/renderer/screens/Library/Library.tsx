import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../api'
import { Button } from '../../components/Button'
import { PageTransition } from '../../components/PageTransition'
import { Spinner } from '../../components/Spinner'
import { useToast } from '../../components/toastContext'
import { strings } from '../../strings'
import type { InstalledTest } from '../../../shared/content/installed'
import type { UpdateItem } from '../../../shared/ipc'
import { UpdatePanel } from './UpdatePanel'
import styles from './Library.module.css'

const t = strings.library

function TestTile({
  test,
  section
}: {
  test: InstalledTest
  section: string | null
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const kind = test.kind === 'academic' ? t.kindAcademic : t.kindGeneral
  const heading = <h3 className={styles.tileTitle}>{test.title}</h3>
  const badges = (
    <div className={styles.badges}>
      <span className={styles.badge}>{kind}</span>
      {(section ? [section] : test.sections).map((name) => (
        <span key={name} className={styles.badge}>
          {name}
        </span>
      ))}
      {!test.valid && <span className={`${styles.badge} ${styles.badgeInvalid}`}>{t.invalid}</span>}
    </div>
  )

  if (test.valid) {
    return (
      <li className={styles.tile}>
        <Link
          to={section ? `/tests/${test.id}?section=${section}` : `/tests/${test.id}`}
          className={styles.link}
        >
          {heading}
          {badges}
        </Link>
      </li>
    )
  }

  return (
    <li className={styles.tile}>
      {heading}
      {badges}
      <button
        type="button"
        className={styles.errorToggle}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? t.hideErrors : t.showErrors}
      </button>
      {open && (
        <ul className={styles.errors}>
          {test.errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
    </li>
  )
}

export function Library(): React.JSX.Element {
  const showToast = useToast()
  const [params] = useSearchParams()
  const wanted = params.get('section')
  const section =
    wanted === 'reading' || wanted === 'listening' || wanted === 'writing' ? wanted : null
  const [tests, setTests] = useState<InstalledTest[] | null>(null)
  const [updates, setUpdates] = useState<UpdateItem[] | null | undefined>(undefined)

  const reload = useCallback(() => {
    api.content
      .listInstalled()
      .then(setTests)
      .catch(() => showToast(strings.errors.load))
  }, [showToast])

  useEffect(reload, [reload])

  async function checkForUpdates(): Promise<void> {
    setUpdates(null)
    try {
      setUpdates(await api.content.checkUpdates())
    } catch (error) {
      setUpdates(undefined)
      showToast(error instanceof Error ? error.message : t.checkFailed)
    }
  }

  async function importFolder(): Promise<void> {
    try {
      const report = await api.content.importFolder()
      if (!report) return
      if (report.failed.length > 0)
        showToast(report.failed.map((f) => `${f.id}: ${f.error}`).join('\n'))
      else showToast(t.imported)
      reload()
    } catch (error) {
      showToast(error instanceof Error ? error.message : t.importFailed)
    }
  }

  // Invalid tests stay visible so their errors can be read.
  const shown = tests?.filter((test) => !section || !test.valid || test.sections.includes(section))

  return (
    <PageTransition>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>{section ? t.sectionTitle[section] : t.title}</h1>
          {section && (
            <Link to="/library" className={styles.allTests}>
              {t.allTests}
            </Link>
          )}
        </div>
        <div className={styles.toolbar}>
          <Button variant="secondary" disabled={updates === null} onClick={checkForUpdates}>
            {t.checkUpdates}
          </Button>
          <Button variant="secondary" onClick={importFolder}>
            {t.importFolder}
          </Button>
        </div>
      </div>

      {updates === null && <Spinner />}
      {updates && <UpdatePanel items={updates} onInstalled={reload} />}

      {tests === null && <Spinner />}
      {tests?.length === 0 && (
        <div className={styles.empty}>
          <h2>{t.emptyTitle}</h2>
          <p>{t.emptyHint}</p>
        </div>
      )}
      {shown && shown.length > 0 && (
        <ul className={styles.grid}>
          {shown.map((test) => (
            <TestTile key={test.id} test={test} section={section} />
          ))}
        </ul>
      )}
    </PageTransition>
  )
}
