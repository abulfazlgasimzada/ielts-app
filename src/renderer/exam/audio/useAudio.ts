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
  isPlaying: boolean
  seek(ms: number): void
  toggle(): void
}

function safeVolume(volume: number): number {
  return Math.min(1, Math.max(0, Number.isFinite(volume) ? volume : 1))
}

export function useAudio(options: Options): AudioState {
  const { src, mode, startAtMs, playing, volume } = options
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const latest = useRef(options)
  const lastProgress = useRef(-Infinity)
  const [positionMs, setPositionMs] = useState(startAtMs)
  const [durationMs, setDurationMs] = useState(0)
  const [ready, setReady] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)

  useEffect(() => {
    latest.current = options
  })

  function play(audio: HTMLAudioElement): void {
    if (!audio.paused) return
    void audio.play()?.catch((err: unknown) => {
      // a pause or a new src interrupting play() is not a real failure
      if (err instanceof Error && err.name === 'AbortError') return
      latest.current.onError()
    })
  }

  function reportProgress(audio: HTMLAudioElement): void {
    lastProgress.current = Date.now()
    latest.current.onProgress(audio.currentTime * 1000)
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
      setPositionMs(audio.currentTime * 1000)
      if (Date.now() - lastProgress.current >= PROGRESS_INTERVAL_MS) reportProgress(audio)
    }
    const onPlay = (): void => setIsPlaying(true)
    const onPause = (): void => {
      setIsPlaying(false)
      reportProgress(audio)
    }
    const onEnd = (): void => {
      setIsPlaying(false)
      reportProgress(audio)
      latest.current.onEnded()
    }
    const onErr = (): void => latest.current.onError()

    audio.addEventListener('loadedmetadata', onMeta)
    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('ended', onEnd)
    audio.addEventListener('error', onErr)
    return () => {
      audio.removeEventListener('loadedmetadata', onMeta)
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('ended', onEnd)
      audio.removeEventListener('error', onErr)
      if (audio.src) reportProgress(audio)
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      audioRef.current = null
    }
  }, [])

  // load the file and jump to the start position before anything plays
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    lastProgress.current = -Infinity
    /* eslint-disable react-hooks/set-state-in-effect */
    setReady(false)
    if (src === null) {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      setPositionMs(0)
      setDurationMs(0)
      return
    }
    audio.src = src
    audio.currentTime = startAtMs / 1000
    setPositionMs(startAtMs)
    /* eslint-enable react-hooks/set-state-in-effect */
    if (latest.current.playing) play(audio)
  }, [src, startAtMs])

  useEffect(() => {
    const audio = audioRef.current
    // a new src or start position is handled by the effect above
    if (!audio || latest.current.src === null) return
    if (playing) play(audio)
    else audio.pause()
  }, [playing])

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = safeVolume(volume)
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

  return { positionMs, durationMs, ready, isPlaying, seek, toggle }
}
