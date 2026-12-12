// Records a short demo of the built app and converts it to docs/readme/demo.gif.
// Usage: npm run build && npm run demo   (needs ffmpeg on the PATH)
import { _electron as electron } from '@playwright/test'
import type { Locator } from '@playwright/test'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

const sampleContent = resolve('sample-content')
const data = mkdtempSync(join(tmpdir(), 'ielts-demo-data-'))
const videoDir = mkdtempSync(join(tmpdir(), 'ielts-demo-video-'))
const gif = 'docs/readme/demo.gif'

const app = await electron.launch({
  args: ['.'],
  env: { ...process.env, IELTS_DATA_DIR: data },
  recordVideo: { dir: videoDir, size: { width: 1280, height: 800 } }
})
const page = await app.firstWindow()
await page.waitForLoadState('domcontentloaded')
await page.waitForSelector('html[data-splash="done"]', { state: 'attached' })

const pause = (ms: number): Promise<void> => page.waitForTimeout(ms)
const btn = (name: string | RegExp, exact = false): Locator =>
  page.getByRole('button', { name, exact })
const go = async (hash: string): Promise<void> => {
  await page.evaluate((h) => (location.hash = h), hash)
  await pause(500)
}

await app.evaluate(({ dialog }, folder) => {
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })
}, sampleContent)

await pause(1500)
await go('#/library')
await btn('Import folder').click()
const test = page.locator('a[href="#/tests/sample-academic-1"]')
await test.waitFor()
await pause(1200)
await test.click()
await pause(1000)
await page.getByRole('radio', { name: 'Reading' }).click()
await page.getByRole('radio', { name: 'Practice' }).click()
await pause(800)
await btn('Start', true).click()
await pause(1200)
await btn('Start test').click()
await pause(1500)

const q1 = page.getByRole('textbox', { name: 'Question 1', exact: true })
await q1.pressSequentially('iron baskets', { delay: 90 })
await pause(500)
await page
  .getByRole('textbox', { name: 'Question 2', exact: true })
  .pressSequentially('coal', { delay: 90 })
await pause(700)

const para = page
  .locator('p')
  .filter({ hasText: /\w{6,}/ })
  .first()
await para.scrollIntoViewIfNeeded()
await para.dblclick({ position: { x: 430, y: 10 } })
await pause(900)
await page
  .getByRole('toolbar', { name: 'Selection' })
  .getByRole('button', { name: 'Highlight' })
  .click()
await pause(1200)

await btn('Check answers').click()
await pause(2200)
await btn('Finish').click()
await pause(500)
const confirm = page.getByRole('dialog')
if (await confirm.isVisible().catch(() => false)) await confirm.getByRole('button').last().click()
await pause(3500)

await app.close()
const webm = readdirSync(videoDir).find((f) => f.endsWith('.webm'))
if (!webm) throw new Error('no video was recorded')
const src = join(videoDir, webm)
const palette = join(videoDir, 'palette.png')
const filters = 'fps=12,scale=960:-1:flags=lanczos'
execFileSync('ffmpeg', ['-y', '-i', src, '-vf', `${filters},palettegen=max_colors=128`, palette], {
  stdio: 'ignore'
})
execFileSync(
  'ffmpeg',
  [
    '-y',
    '-i',
    src,
    '-i',
    palette,
    '-lavfi',
    `${filters}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=4`,
    gif
  ],
  { stdio: 'ignore' }
)
rmSync(videoDir, { recursive: true, force: true })
rmSync(data, { recursive: true, force: true })
console.log('saved', gif)
