import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api'
import { Button } from '../../components/Button'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { useToast } from '../../components/toastContext'
import { strings } from '../../strings'
import styles from './Settings.module.css'

const t = strings.gemini
const errors = strings.writingResults.errors
const EXPLAINED_KEY = 'gemini-explained'
const GUIDE_URL =
  'https://github.com/abulfazlgasimzada/ielts-app/blob/main/docs/guide.md#writing-feedback-gemini'

function wasExplained(): boolean {
  try {
    return localStorage.getItem(EXPLAINED_KEY) === '1'
  } catch {
    return false
  }
}

function markExplained(): void {
  try {
    localStorage.setItem(EXPLAINED_KEY, '1')
  } catch {
    // the dialog will simply show again next time
  }
}

export function GeminiSettings(): React.JSX.Element {
  const showToast = useToast()
  const [hasKey, setHasKey] = useState(false)
  const [model, setModel] = useState('')
  const [models, setModels] = useState<string[]>([])
  const [key, setKey] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [explaining, setExplaining] = useState(false)

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const status = await api.gemini.status()
      setHasKey(status.hasKey)
      setModel(status.model)
      setModels(status.hasKey ? await api.gemini.models() : [])
    } catch {
      showToast(strings.errors.load)
    }
  }, [showToast])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
  }, [refresh])

  async function save(): Promise<void> {
    setExplaining(false)
    setSaving(true)
    setError(null)
    try {
      const result = await api.gemini.setKey(key.trim())
      if (result.ok) {
        markExplained()
        setKey('')
        await refresh()
      } else {
        setError(result.error === 'storage' ? t.saveFailed : errors[result.error])
      }
    } catch {
      setError(t.saveFailed)
    } finally {
      setSaving(false)
    }
  }

  function onSaveClick(): void {
    if (!key.trim()) return
    if (wasExplained()) void save()
    else setExplaining(true)
  }

  async function remove(): Promise<void> {
    try {
      await api.gemini.removeKey()
      setError(null)
      await refresh()
    } catch {
      showToast(strings.settings.saveFailed)
    }
  }

  function changeModel(value: string): void {
    setModel(value)
    api.settings.set({ geminiModel: value }).catch(() => showToast(strings.settings.saveFailed))
  }

  return (
    <section className={styles.panel} aria-labelledby="gemini-title">
      <div className={styles.cardHead}>
        <h2 id="gemini-title" className={styles.cardTitle}>
          {t.title}
        </h2>
        <span className={`${styles.pill} ${hasKey ? styles.pillOn : ''}`}>
          {hasKey ? t.keySaved : t.noKey}
        </span>
      </div>
      <label htmlFor="gemini-key" className={styles.field}>
        {t.keyLabel}
      </label>
      <div className={`${styles.row} ${styles.keyRow}`}>
        <input
          id="gemini-key"
          type="password"
          autoComplete="off"
          spellCheck={false}
          className={styles.input}
          value={key}
          aria-invalid={error !== null}
          onChange={(event) => {
            setKey(event.target.value)
            setError(null)
          }}
        />
        <Button variant="secondary" disabled={saving} onClick={onSaveClick}>
          {t.saveKey}
        </Button>
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      {hasKey && (
        <div className={styles.group}>
          <label htmlFor="gemini-model" className={styles.field}>
            {t.model}
          </label>
          <div className={`${styles.row} ${styles.modelRow}`}>
            <select
              id="gemini-model"
              className={`${styles.input} ${styles.select}`}
              value={model}
              onChange={(event) => changeModel(event.target.value)}
            >
              <option value="">{t.automatic}</option>
              {model && !models.includes(model) && <option value={model}>{model}</option>}
              {models.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <Button variant="secondary" className={styles.danger} onClick={() => void remove()}>
              {t.removeKey}
            </Button>
          </div>
        </div>
      )}

      <a
        className={styles.guideLink}
        href={GUIDE_URL}
        target="_blank"
        rel="noreferrer"
        onClick={(event) => {
          event.preventDefault()
          api.app.openExternal(GUIDE_URL).catch(() => {})
        }}
      >
        {t.howToGet}
      </a>

      {explaining && (
        <ConfirmDialog
          title={t.explainTitle}
          text={t.explainText}
          confirmLabel={t.explainConfirm}
          cancelLabel={t.explainCancel}
          onConfirm={() => void save()}
          onCancel={() => setExplaining(false)}
        />
      )}
    </section>
  )
}
