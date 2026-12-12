import { useEffect, useRef, useState } from 'react'
import { api } from '../../api'
import { Button } from '../../components/Button'
import { PageTransition } from '../../components/PageTransition'
import { Segmented } from '../../components/Segmented'
import { useToast } from '../../components/toastContext'
import icon from '../../assets/icon-full.svg'
import { strings } from '../../strings'
import { DEFAULT_CONTENT_MANIFEST_URL } from '../../../shared/config'
import { DEFAULT_SETTINGS, type Settings as SettingsData } from '../../../shared/settings'
import { GeminiSettings } from './GeminiSettings'
import styles from './Settings.module.css'

const t = strings.settings
const SAVE_DELAY_MS = 500
const GITHUB_URL = 'https://github.com/abulfazlgasimzada/ielts-app'

const fontOptions: { value: SettingsData['examFontScale']; label: string }[] = [
  { value: 'standard', label: t.fontStandard },
  { value: 'large', label: t.fontLarge },
  { value: 'extra-large', label: t.fontExtraLarge }
]

const contrastOptions: { value: SettingsData['examContrast']; label: string }[] = [
  { value: 'match-app', label: t.contrastMatchApp },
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
  const pendingUrl = useRef<string | null>(null)
  const nameRef = useRef(DEFAULT_SETTINGS.candidateName)
  const savedName = useRef(DEFAULT_SETTINGS.candidateName)

  useEffect(() => {
    api.settings
      .get()
      .then((loaded) => {
        setSettings(loaded)
        setUrl(loaded.contentManifestUrl)
        setName(loaded.candidateName)
        nameRef.current = loaded.candidateName
        savedName.current = loaded.candidateName
      })
      .catch(() => showToast(strings.errors.load))
    api.app
      .version()
      .then(setVersion)
      .catch(() => {})
  }, [showToast])

  useEffect(
    () => () => {
      clearTimeout(saveTimer.current)
      const patch: Partial<SettingsData> = {}
      if (pendingUrl.current !== null) patch.contentManifestUrl = pendingUrl.current
      const finalName = nameRef.current.trim() || DEFAULT_SETTINGS.candidateName
      if (finalName !== savedName.current) patch.candidateName = finalName
      if (Object.keys(patch).length > 0) void api.settings.set(patch).catch(() => {})
    },
    []
  )

  function save(patch: Partial<SettingsData>): void {
    if (patch.contentManifestUrl !== undefined) pendingUrl.current = null
    if (patch.candidateName !== undefined) savedName.current = patch.candidateName
    api.settings
      .set(patch)
      .then(setSettings)
      .catch(() => showToast(t.saveFailed))
  }

  function changeUrl(value: string): void {
    setUrl(value)
    setUrlError(false)
    clearTimeout(saveTimer.current)
    pendingUrl.current = null
    if (isHttpsUrl(value)) {
      pendingUrl.current = value
      saveTimer.current = setTimeout(() => save({ contentManifestUrl: value }), SAVE_DELAY_MS)
    }
  }

  function validateUrl(): void {
    if (!isHttpsUrl(url)) {
      clearTimeout(saveTimer.current)
      pendingUrl.current = null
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
          onChange={(event) => {
            setName(event.target.value)
            nameRef.current = event.target.value
          }}
          onBlur={() => save({ candidateName: name.trim() || DEFAULT_SETTINGS.candidateName })}
        />
      </section>

      <section className={styles.panel}>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={settings.checkAppUpdates}
            onChange={(event) => save({ checkAppUpdates: event.target.checked })}
          />
          {t.checkAppUpdates}
        </label>
      </section>

      <GeminiSettings />

      <section className={`${styles.panel} ${styles.about}`}>
        <h2>{t.about}</h2>
        <div className={styles.aboutHead}>
          <img src={icon} alt="" width={56} height={56} />
          <div>
            <p className={styles.appName}>{strings.appName}</p>
            <p className={styles.version}>
              {t.appVersion} {version}
            </p>
          </div>
        </div>
        <p>{strings.tagline}</p>
        <p>{t.disclaimer}</p>
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noreferrer"
          onClick={(event) => {
            event.preventDefault()
            api.app.openExternal(GITHUB_URL).catch(() => {})
          }}
        >
          {t.github}
        </a>
      </section>
    </PageTransition>
  )
}
