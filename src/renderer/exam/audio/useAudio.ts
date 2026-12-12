import { useCallback, useEffect, useRef, useState } from 'react'

type Options = {
  src: string | null
  mode: 'exam' | 'practice'
  startAtMs: number
  playing: boolean
  volume: number
  onProgress(ms: number): void
  onEnded(): void
  onError(): void
}

const PROGRESS_INTERVAL_MS = 1000

type AudioState = {
  positionMs: number
  durationMs: number
  ready: boolean
  seek(ms: number): void
  toggle(): void
}

export function useAudio(options: Options): AudioState {
  const { src, mode, startAtMs, playing, volume } = options
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const latest = useRef(options)
  const lastProgress = useRef(-Infinity)
  const [positionMs, setPositionMs] = useState(startAtMs)
  const [durationMs, setDurationMs] = useState(0)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    latest.current = options
  })

  function play(audio: HTMLAudioElement): void {
    void audio.play()?.catch(() => latest.current.onError())
  }

  // one element for the lifetime of the hook
  useEffect(() => {
    const audio = new Audio()
    audio.preload = 'auto'
    audioRef.current = audio

    const onMeta = (): void => {
      const ms = audio.duration * 1000
      setDurationMs(Number.isFinite(ms) ? ms : 0)
      setReady(true)
    }
    const onTime = (): void => {
      const ms = audio.currentTime * 1000
      setPositionMs(ms)
      const now = Date.now()
      if (now - lastProgress.current >= PROGRESS_INTERVAL_MS) {
        lastProgress.current = now
        latest.current.onProgress(ms)
      }
    }
    const onEnd = (): void => latest.current.onEnded()
    const onErr = (): void => latest.current.onError()

    audio.addEventListener('loadedmetadata', onMeta)
    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('ended', onEnd)
    audio.addEventListener('error', onErr)
    return () => {
      audio.pause()
      audio.removeEventListener('loadedmetadata', onMeta)
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('ended', onEnd)
      audio.removeEventListener('error', onErr)
      audioRef.current = null
    }
  }, [])

  // load the file and jump to the start position before anything plays
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    setReady(false)
    if (src === null) {
      audio.removeAttribute('src')
      return
    }
    audio.src = src
    audio.currentTime = startAtMs / 1000
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPositionMs(startAtMs)
    if (latest.current.playing) play(audio)
  }, [src, startAtMs])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || src === null) return
    if (playing) play(audio)
    else audio.pause()
  }, [playing, src])

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = Math.min(1, Math.max(0, volume))
  }, [volume])

  const seek = useCallback(
    (ms: number): void => {
      const audio = audioRef.current
      if (mode === 'exam' || !audio || !Number.isFinite(ms)) return
      const max = Number.isFinite(audio.duration) ? audio.duration * 1000 : ms
      const clamped = Math.min(Math.max(ms, 0), max)
      audio.currentTime = clamped / 1000
      setPositionMs(clamped)
    },
    [mode]
  )

  const toggle = useCallback((): void => {
    const audio = audioRef.current
    if (mode === 'exam' || !audio) return
    if (audio.paused) play(audio)
    else audio.pause()
  }, [mode])

  return { positionMs, durationMs, ready, seek, toggle }
}
