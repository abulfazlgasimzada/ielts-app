import { useId } from 'react'
import type { Settings } from '../../../shared/settings'
import { useFocusTrap } from './useFocusTrap'
import styles from './shell.module.css'

type Props = {
  fontScale: Settings['examFontScale']
  contrast: Settings['examContrast']
  onChange: (patch: Partial<Pick<Settings, 'examFontScale' | 'examContrast'>>) => void
  onClose: () => void
}

const fontOptions: { value: Settings['examFontScale']; label: string }[] = [
  { value: 'standard', label: 'Standard' },
  { value: 'large', label: 'Large' },
  { value: 'extra-large', label: 'Extra large' }
]

const contrastOptions: { value: Settings['examContrast']; label: string }[] = [
  { value: 'match-app', label: 'Match app' },
  { value: 'black-on-white', label: 'Black on white' },
  { value: 'white-on-black', label: 'White on black' },
  { value: 'yellow-on-black', label: 'Yellow on black' }
]

export function ExamSettingsPanel({
  fontScale,
  contrast,
  onChange,
  onClose
}: Props): React.JSX.Element {
  const titleId = useId()
  const name = useId()

  const dialog = useFocusTrap<HTMLDivElement>(onClose)

  return (
    <div className={styles.backdrop}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.dialog}
      >
        <h2 id={titleId} className={styles.dialogTitle}>
          Settings
        </h2>
        <fieldset className={styles.fieldset}>
          <legend>Text size</legend>
          {fontOptions.map((option) => (
            <label key={option.value}>
              <input
                type="radio"
                name={`${name}-font`}
                checked={fontScale === option.value}
                onChange={() => onChange({ examFontScale: option.value })}
              />
              {option.label}
            </label>
          ))}
        </fieldset>
        <fieldset className={styles.fieldset}>
          <legend>Colours</legend>
          {contrastOptions.map((option) => (
            <label key={option.value}>
              <input
                type="radio"
                name={`${name}-contrast`}
                checked={contrast === option.value}
                onChange={() => onChange({ examContrast: option.value })}
              />
              {option.label}
            </label>
          ))}
        </fieldset>
        <button type="button" className={styles.dialogButton} onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  )
}
