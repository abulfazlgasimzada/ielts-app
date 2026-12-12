// Takes clean light and dark screenshots of the real app for the website.
// Usage: npm run build && npm run site-shots -- <folder>
import { copyFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

// site name -> screenshot name from take-screenshots.mts
const picks: Record<string, string> = {
  home: 'home',
  library: 'library',
  exam: 'highlight-menu',
  reading: 'exam-real',
  listening: 'listening-exam',
  writing: 'writing-editor',
  'writing-feedback': 'writing-graded',
  results: 'results',
  history: 'history'
}

const target = process.argv[2]
if (!target) {
  console.error('usage: site-shots <folder>')
  process.exit(2)
}
const out = resolve(target)
mkdirSync(out, { recursive: true })

for (const scheme of ['light', 'dark']) {
  const dir = mkdtempSync(join(tmpdir(), `site-shots-${scheme}-`))
  execFileSync('npx', ['tsx', 'scripts/take-screenshots.mts'], {
    stdio: 'ignore',
    env: { ...process.env, SHOTS_DIR: dir, SHOTS_PLAIN: '1', SHOTS_SCHEME: scheme }
  })
  for (const [name, source] of Object.entries(picks)) {
    copyFileSync(join(dir, `${source}.png`), join(out, `${name}-${scheme}.png`))
  }
  console.log(`${scheme}: done`)
}
