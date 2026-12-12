import { useEffect, useRef, useState } from 'react'
import type { Test } from '../../../shared/content/schema'
import { inReview, type SessionAction, type SessionState } from '../../../shared/exam/session'
import { strings } from '../../strings'
import { partNumber } from '../numbers'
import { useAudio } from '../audio/useAudio'
import { QuestionList } from '../questions/QuestionList'
import type { AnswerHandler, Review } from '../questions/types'
import { PracticePlayer } from './PracticePlayer'
import { Transcript } from './Transcript'
import styles from './listening.module.css'

type Props = {
  test: Test
  testId: string
  state: SessionState
  dispatch: (action: SessionAction) => void
  volume: number
  onVolume: (value: number) => void
  onAnswer: AnswerHandler
  review?: Review
  locked: boolean
  checked: boolean
}

type Start = { part: number; ms: number; loaded: boolean }

// The file only reloads when this changes, so it must not follow the live position.
// It is taken from the saved position the first time the part runs after mount,
// and again when the playing part changes. A pause and resume keeps it.
function useStartPosition(partIndex: number, positionMs: number, running: boolean): number {
  const [start, setStart] = useState<Start>({
    part: partIndex,
    ms: positionMs,
    loaded: false
  })
  if (start.part !== partIndex) {
    setStart({ part: partIndex, ms: positionMs, loaded: running })
  } else if (running && !start.loaded) {
    setStart({ part: partIndex, ms: positionMs, loaded: true })
  }
  return start.ms
}

export function ListeningView({
  test,
  testId,
  state,
  dispatch,
  volume,
  onVolume,
  onAnswer,
  review,
  locked,
  checked
}: Props): React.JSX.Element | null {
  const parts = test.listening?.parts ?? []
  const exam = state.mode === 'exam'
  const running = state.status === 'running'
  const audio = state.audio
  const playingIndex = audio?.partIndex ?? 0
  const playing = parts.find((p) => p.id === state.partIds[playingIndex])
  const viewed = parts.find((p) => p.id === state.partIds[state.currentPartIndex])
  const finished = audio?.finished ?? false

  const [failed, setFailed] = useState<number[]>([])
  const playingFailed = failed.includes(playingIndex)
  const startAtMs = useStartPosition(playingIndex, audio?.positionMs ?? 0, running)
  const position = useRef(0)
  useEffect(() => {
    position.current = audio?.positionMs ?? 0
  })

  // a broken file in an exam stands in for the audio: the clock keeps its pace
  // and the next part still starts on time
  const durationMs = (playing?.audio.durationSec ?? 0) * 1000
  useEffect(() => {
    if (!exam || !running || !playingFailed || finished) return
    const t0 = Date.now()
    const from = position.current
    const id = setInterval(() => {
      const ms = from + (Date.now() - t0)
      if (ms >= durationMs) dispatch({ type: 'audioEnded' })
      else dispatch({ type: 'audioProgress', partIndex: playingIndex, positionMs: ms })
    }, 1000)
    return () => clearInterval(id)
  }, [exam, running, playingFailed, finished, durationMs, playingIndex, dispatch])

  const src =
    playing && !finished && !(exam && playingFailed)
      ? `ielts-content://test/${testId}/${encodeURI(playing.audio.src)}`
      : null

  const player = useAudio({
    src,
    mode: state.mode,
    startAtMs,
    playing: running && !finished,
    volume,
    onProgress: (ms) =>
      dispatch({ type: 'audioProgress', partIndex: playingIndex, positionMs: ms }),
    onEnded: () => dispatch({ type: 'audioEnded' }),
    onError: () =>
      setFailed((list) => (list.includes(playingIndex) ? list : [...list, playingIndex]))
  })

  if (!viewed) return null
  const sectionNumber = (index: number): number => {
    const part = parts.find((p) => p.id === state.partIds[index])
    return part ? partNumber(test, 'listening', part) : index + 1
  }
  const banners = exam ? failed : failed.filter((i) => i === playingIndex)

  return (
    <div className={styles.view}>
      <div className={styles.content}>
        {inReview(state) && (
          <p role="status" className={styles.banner}>
            {strings.listening.review}
          </p>
        )}
        {banners.map((i) => (
          <p key={i} role="alert" className={`${styles.banner} ${styles.alert}`}>
            {strings.listening.audioFailed(sectionNumber(i))}
          </p>
        ))}
        {!exam && (
          <PracticePlayer
            positionMs={player.positionMs}
            durationMs={player.durationMs || durationMs}
            isPlaying={player.isPlaying}
            volume={volume}
            onVolume={onVolume}
            onToggle={player.toggle}
            onSeek={player.seek}
          />
        )}
        <QuestionList
          groups={viewed.groups}
          testId={testId}
          responses={state.responses}
          onAnswer={onAnswer}
          review={review}
          locked={locked}
        />
        {checked && viewed.transcript && <Transcript blocks={viewed.transcript} testId={testId} />}
      </div>
    </div>
  )
}
