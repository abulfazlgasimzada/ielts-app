import { useEffect, useState } from 'react'
import { api } from '../../api'
import { Button } from '../../components/Button'
import { ProgressBar } from '../../components/ProgressBar'
import { useToast } from '../../components/toastContext'
import { strings } from '../../strings'
import type { UpdateItem } from '../../../shared/ipc'
import styles from './Library.module.css'

const t = strings.library

type Props = {
  items: UpdateItem[]
  onInstalled: () => void
}

type Outcome = { ok: true } | { ok: false; error: string }

function statusLabel(status: UpdateItem['status']): string {
  if (status === 'new') return t.statusNew
  if (status === 'update') return t.statusUpdate
  return t.statusInstalled
}

export function UpdatePanel({ items, onInstalled }: Props): React.JSX.Element {
  const showToast = useToast()
  const [checked, setChecked] = useState<Set<string>>(
    () => new Set(items.filter((item) => item.status !== 'installed').map((i) => i.entry.id))
  )
  const [progress, setProgress] = useState<Record<string, number>>({})
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({})
  const [installing, setInstalling] = useState(false)

  useEffect(
    () =>
      api.content.onProgress((p) => setProgress((prev) => ({ ...prev, [p.id]: p.done / p.total }))),
    []
  )

  function toggle(id: string): void {
    setChecked((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  async function installChecked(): Promise<void> {
    const ids = items.filter((i) => checked.has(i.entry.id)).map((i) => i.entry.id)
    setInstalling(true)
    try {
      const report = await api.content.install(ids)
      const next: Record<string, Outcome> = {}
      report.installed.forEach((id) => (next[id] = { ok: true }))
      report.failed.forEach((f) => (next[f.id] = { ok: false, error: f.error }))
      setOutcomes(next)
      if (report.installed.length > 0) onInstalled()
    } catch (error) {
      const message = error instanceof Error ? error.message : strings.errors.load
      const failed: Record<string, Outcome> = {}
      ids.forEach((id) => (failed[id] = { ok: false, error: message }))
      setOutcomes(failed)
      showToast(message)
    } finally {
      setInstalling(false)
    }
  }

  return (
    <section className={styles.updates}>
      <h2 className={styles.updatesTitle}>{t.updatesTitle}</h2>
      {items.length === 0 ? (
        <p className={styles.meta}>{t.upToDate}</p>
      ) : (
        <ul className={styles.updateList}>
          {items.map(({ entry, status }) => {
            const outcome = outcomes[entry.id]
            const fraction = progress[entry.id]
            return (
              <li key={entry.id} className={styles.updateRow}>
                <label className={styles.updateLabel}>
                  <input
                    type="checkbox"
                    checked={checked.has(entry.id)}
                    disabled={installing}
                    onChange={() => toggle(entry.id)}
                  />
                  <span>{entry.title}</span>
                  <span className={styles.badge}>{statusLabel(status)}</span>
                </label>
                <span className={styles.meta}>
                  {t.version} {entry.version}
                </span>
                {installing && fraction !== undefined && !outcome && (
                  <div className={styles.rowStatus}>
                    <ProgressBar value={fraction} />
                  </div>
                )}
                {outcome?.ok && <span className={styles.rowStatus}>{t.done}</span>}
                {outcome && !outcome.ok && (
                  <span className={`${styles.rowStatus} ${styles.failure}`}>{outcome.error}</span>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {items.length > 0 && (
        <Button
          variant="primary"
          disabled={installing || checked.size === 0}
          onClick={installChecked}
        >
          {t.install}
        </Button>
      )}
    </section>
  )
}
