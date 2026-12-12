// macOS-only dev tool: turns listening/script.json of the sample test into
// part1.m4a..part4.m4a with the system `say` voice and `afconvert`, then writes
// the audio durations back into test.json. Run with `npm run sample-audio`.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const SAMPLE_RATE = 22050
const GAP_MS = 600
const WAV_HEADER = 44

type Line = { voice: string; speaker?: string; text: string }
type ScriptFile = { parts: { id: string; title: string; lines: Line[] }[] }

const testDir = resolve(__dirname, '../sample-content/tests/sample-academic-1')
const listeningDir = join(testDir, 'listening')

// say can print "Reed (English (UK))" style names; plain names pick the default language.
const voiceNames: Record<string, string> = {
  Shelley: 'Shelley (English (UK))',
  Reed: 'Reed (English (UK))'
}

function sayToPcm(voice: string, text: string, workDir: string): Buffer {
  const file = join(workDir, 'line.wav')
  execFileSync('say', [
    '-v',
    voiceNames[voice] ?? voice,
    `--data-format=LEI16@${SAMPLE_RATE}`,
    '-o',
    file,
    text
  ])
  return readFileSync(file).subarray(WAV_HEADER)
}

function wavFile(pcm: Buffer): Buffer {
  const header = Buffer.alloc(WAV_HEADER)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + pcm.length, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(SAMPLE_RATE, 24)
  header.writeUInt32LE(SAMPLE_RATE * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([header, pcm])
}

function main(): void {
  const script: ScriptFile = JSON.parse(readFileSync(join(listeningDir, 'script.json'), 'utf8'))
  const testPath = join(testDir, 'test.json')
  const test = JSON.parse(readFileSync(testPath, 'utf8'))
  const workDir = mkdtempSync(join(tmpdir(), 'sample-audio-'))
  const silence = Buffer.alloc(Math.round((SAMPLE_RATE * GAP_MS) / 1000) * 2)

  try {
    script.parts.forEach((part, i) => {
      const chunks: Buffer[] = []
      part.lines.forEach((line, n) => {
        if (n > 0) chunks.push(silence)
        chunks.push(sayToPcm(line.voice, line.text, workDir))
      })
      const pcm = Buffer.concat(chunks)
      const wav = join(workDir, `part${i + 1}.wav`)
      const out = join(listeningDir, `part${i + 1}.m4a`)
      writeFileSync(wav, wavFile(pcm))
      execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '64000', wav, out])
      const durationSec = Math.round(pcm.length / 2 / SAMPLE_RATE)
      const target = test.listening?.parts?.[i]
      if (target) target.audio.durationSec = durationSec
      console.log(`part${i + 1}.m4a: ${durationSec} s`)
    })
  } finally {
    rmSync(workDir, { recursive: true, force: true })
  }

  writeFileSync(testPath, JSON.stringify(test, null, 2) + '\n')
}

main()
