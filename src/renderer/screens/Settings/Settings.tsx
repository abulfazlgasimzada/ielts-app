import { useEffect, useRef, useState } from 'react'
import { api } from '../../api'
import { Button } from '../../components/Button'
import { PageTransition } from '../../components/PageTransition'
import { Segmented } from '../../components/Segmented'
import { useToast } from '../../components/toastContext'
import { strings } from '../../strings'
import { DEFAULT_CONTENT_MANIFEST_URL } from '../../../shared/config'
import { DEFAULT_SETTINGS, type Settings as SettingsData } from '../../../shared/settings'
import styles from './Settings.module.css'

const t = strings.settings
const SAVE_DELAY_MS = 500

const fontOptions: { value: SettingsData['examFontScale']; label: string }[] = [
  { value: 'standard', label: t.fontStandard },
  { value: 'large', label: t.fontLarge },
  { value: 'extra-large', label: t.fontExtraLarge }
]

const contrastOptions: { value: SettingsData['examContrast']; label: string }[] = [
  { value: 'black-on-white', label: t.contrastBlackOnWhite },
  { value: 'white-on-black', label: t.contrastWhiteOnBlack },
  { value: 'yellow-on-black', label: t.contrastYellowOnBlack }
]

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

export function Settings(): React.JSX.Element {
  const showToast = useToast()
  const [settings, setSettings] = useState<SettingsData>(DEFAULT_SETTINGS)
  const [url, setUrl] = useState(DEFAULT_SETTINGS.contentManifestUrl)
  const [urlError, setUrlError] = useState(false)
  const [name, setName] = useState(DEFAULT_SETTINGS.candidateName)
  const [version, setVersion] = useState('')
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    api.settings
      .get()
      .then((loaded) => {
        setSettings(loaded)
        setUrl(loaded.contentManifestUrl)
        setName(loaded.candidateName)
      })
      .catch(() => showToast(strings.errors.load))
    api.app.version().then(setVersion)
    return () => clearTimeout(saveTimer.current)
  }, [showToast])

  function save(patch: Partial<SettingsData>): void {
    api.settings
      .set(patch)
      .then(setSettings)
      .catch(() => showToast(t.saveFailed))
  }

  function changeUrl(value: string): void {
    setUrl(value)
    setUrlError(false)
    clearTimeout(saveTimer.current)
    if (isHttpsUrl(value)) {
      saveTimer.current = setTimeout(() => save({ contentManifestUrl: value }), SAVE_DELAY_MS)
    }
  }

  function validateUrl(): void {
    if (!isHttpsUrl(url)) {
      clearTimeout(saveTimer.current)
      setUrlError(true)
    }
  }

  function resetUrl(): void {
    clearTimeout(saveTimer.current)
    setUrl(DEFAULT_CONTENT_MANIFEST_URL)
    setUrlError(false)
    save({ contentManifestUrl: DEFAULT_CONTENT_MANIFEST_URL })
  }

  return (
    <PageTransition>
      <h1 className={styles.title}>{t.title}</h1>

      <section className={styles.panel}>
        <label htmlFor="manifest-url" className={styles.field}>
          {t.manifestUrl}
        </label>
        <div className={styles.row}>
          <input
            id="manifest-url"
            className={styles.input}
            value={url}
            aria-invalid={urlError}
            onChange={(event) => changeUrl(event.target.value)}
            onBlur={validateUrl}
          />
          <Button variant="secondary" onClick={resetUrl}>
            {t.reset}
          </Button>
        </div>
        {urlError && <p className={styles.error}>{t.urlError}</p>}
      </section>

      <section className={styles.panel}>
        <div className={styles.group}>
          <span className={styles.field}>{t.fontScale}</span>
          <Segmented
            label={t.fontScale}
            value={settings.examFontScale}
            options={fontOptions}
            onChange={(examFontScale) => save({ examFontScale })}
          />
        </div>
        <div className={styles.group}>
          <span className={styles.field}>{t.contrast}</span>
          <Segmented
            label={t.contrast}
            value={settings.examContrast}
            options={contrastOptions}
            onChange={(examContrast) => save({ examContrast })}
          />
        </div>
        <div
          className={styles.preview}
          data-exam-font={settings.examFontScale}
          data-exam-contrast={settings.examContrast}
        >
          {t.preview}
        </div>
      </section>

      <section className={styles.panel}>
        <label htmlFor="candidate-name" className={styles.field}>
          {t.candidateName}
        </label>
        <input
          id="candidate-name"
          className={styles.input}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => save({ candidateName: name.trim() || DEFAULT_SETTINGS.candidateName })}
        />
      </section>

      <section className={`${styles.panel} ${styles.about}`}>
        <h2>{t.about}</h2>
        <p>
          {t.appVersion}: {version}
        </p>
        <p>{t.disclaimer}</p>
        <a href="https://github.com/wdest/ielts-app" target="_blank" rel="noreferrer">
          {t.github}
        </a>
      </section>
    </PageTransition>
  )
}
