import { useEffect, useRef } from 'react'
import { api } from '../../api'
import { strings } from '../../strings'
import styles from './SoundCheck.module.css'
import { useDebouncedSave } from './useDebouncedSave'

type Props = {
  volume: number
  onVolume(value: number): void
  onContinue(): void
}

const RAMP = 0.02

type Tone = { ctx: AudioContext; gain: GainNode }

export function SoundCheck({ volume, onVolume, onContinue }: Props): React.JSX.Element {
  const tone = useRef<Tone | null>(null)
  const save = useDebouncedSave((value: number) => {
    api.settings.set({ audioVolume: value }).catch(() => {})
  })
  const t = strings.soundCheck

  useEffect(() => {
    const current = tone.current
    if (current) current.gain.gain.value = volume
  }, [volume])

  useEffect(
    () => () => {
      void tone.current?.ctx.close().catch(() => {})
      tone.current = null
    },
    []
  )

  function playTone(): void {
    void tone.current?.ctx.close().catch(() => {})
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const now = ctx.currentTime
    osc.frequency.value = 440
    // short ramps in and out so the tone does not click
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(volume, now + RAMP)
    gain.gain.setValueAtTime(volume, now + 1 - RAMP)
    gain.gain.linearRampToValueAtTime(0, now + 1)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 1)
    tone.current = { ctx, gain }
  }

  return (
    <div className={styles.root}>
      <h1 className={styles.title}>{t.headphones}</h1>
      <p>{t.hint}</p>
      <button type="button" className={styles.button} onClick={playTone}>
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
