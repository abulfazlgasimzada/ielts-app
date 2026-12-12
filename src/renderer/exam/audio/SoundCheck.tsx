import { api } from '../../api'
import { strings } from '../../strings'
import styles from './SoundCheck.module.css'
import { useDebouncedSave } from './useDebouncedSave'

type Props = {
  volume: number
  onVolume(value: number): void
  onContinue(): void
}

function playTone(volume: number): void {
  const ctx = new AudioContext()
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.value = 440
  gain.gain.value = volume
  osc.connect(gain).connect(ctx.destination)
  osc.onended = () => void ctx.close()
  osc.start()
  osc.stop(ctx.currentTime + 1)
}

export function SoundCheck({ volume, onVolume, onContinue }: Props): React.JSX.Element {
  const save = useDebouncedSave((value: number) => {
    void api.settings.set({ audioVolume: value })
  })
  const t = strings.soundCheck

  return (
    <div className={styles.root}>
      <h1 className={styles.title}>{t.headphones}</h1>
      <p>{t.hint}</p>
      <button type="button" className={styles.button} onClick={() => playTone(volume)}>
        {t.play}
      </button>
      <label className={styles.volume}>
        {t.volume}
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          onChange={(e) => {
            const value = Number(e.target.value)
            onVolume(value)
            save(value)
          }}
        />
      </label>
      <button type="button" className={styles.button} onClick={onContinue}>
        {t.continue}
      </button>
    </div>
  )
}
