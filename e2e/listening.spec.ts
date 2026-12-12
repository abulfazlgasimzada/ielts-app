import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const sampleContent = resolve('sample-content')
const sampleTest = join(sampleContent, 'tests', 'sample-academic-1')

let dataDir: string
const openApps: ElectronApplication[] = []

test.beforeEach(() => {
  dataDir = mkdtempSync(join(tmpdir(), 'ielts-e2e-'))
})

test.afterEach(async () => {
  await Promise.all(openApps.splice(0).map((app) => app.close().catch(() => undefined)))
  rmSync(dataDir, { recursive: true, force: true })
})

function installSampleTest(): void {
  const dest = join(dataDir, 'content', 'sample-academic-1')
  mkdirSync(dest, { recursive: true })
  cpSync(sampleTest, dest, { recursive: true })
  writeFileSync(join(dest, '.meta.json'), JSON.stringify({ version: 1 }))
}

async function launch(): Promise<{ app: ElectronApplication; page: Page }> {
  const app = await electron.launch({
    args: ['.', '--autoplay-policy=no-user-gesture-required'],
    env: { ...process.env, IELTS_DATA_DIR: dataDir }
  })
  openApps.push(app)
  const page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  await page.waitForSelector('html[data-splash="done"]', { state: 'attached' })
  return { app, page }
}

async function openListening(page: Page, exam: boolean): Promise<void> {
  await page.evaluate(() => (window.location.hash = '#/tests/sample-academic-1'))
  await page.getByRole('radio', { name: 'Listening' }).click()
  if (exam) await page.getByRole('radio', { name: 'Real exam' }).click()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
}

async function startExam(page: Page): Promise<void> {
  await openListening(page, true)
  await page.getByRole('button', { name: 'Start test' }).click()
  await page.getByRole('button', { name: 'Play sound' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
}

function savedAudioMs(): number {
  const dir = join(dataDir, 'attempts')
  if (!existsSync(dir)) return 0
  for (const name of readdirSync(dir)) {
    const { session } = JSON.parse(readFileSync(join(dir, name), 'utf8'))
    if (session.audio) return session.audio.positionMs
  }
  return 0
}

test('practice plays part 1 and shows the transcript after checking', async () => {
  installSampleTest()
  const { page } = await launch()
  await openListening(page, false)
  await page.getByRole('button', { name: 'Start test' }).click()

  // the part starts playing on its own; on some machines it is already
  // playing by the time we look, so only press Play if it is still there
  const player = page.getByRole('group', { name: 'Audio player' })
  const play = player.getByRole('button', { name: 'Play' })
  const pause = player.getByRole('button', { name: 'Pause' })
  await expect(play.or(pause)).toBeVisible()
  if (await play.isVisible()) await play.click()
  await expect(pause).toBeVisible()
  await page.waitForTimeout(1000)
  await page.getByRole('textbox', { name: 'Question 1', exact: true }).fill('Whitlock')
  await page.getByRole('button', { name: 'Check answers' }).click()

  await expect(page.getByText('Transcript', { exact: true }).first()).toBeVisible()
})

test('exam resumes the audio from the saved position', async () => {
  installSampleTest()
  const first = await launch()
  await startExam(first.page)
  await expect.poll(savedAudioMs, { timeout: 20_000 }).toBeGreaterThan(2000)
  const saved = savedAudioMs()
  await first.app.close()

  const second = await launch()
  await expect(second.page.getByText('You have an unfinished test')).toBeVisible()
  await second.page.getByRole('button', { name: 'Continue' }).click()
  await second.page.getByRole('button', { name: 'Continue' }).click()
  await expect(second.page.getByText('Part 1 audio is playing')).toBeVisible()
  await second.page.waitForTimeout(1500)
  await expect.poll(savedAudioMs).toBeGreaterThan(saved)
})

test('exam shows an error banner when the audio file is missing', async () => {
  installSampleTest()
  rmSync(join(dataDir, 'content', 'sample-academic-1', 'listening', 'part1.m4a'))
  const { page } = await launch()
  await startExam(page)

  await expect(page.getByRole('alert').filter({ hasText: 'Part 1' })).toBeVisible()
  const answer = page.getByRole('textbox', { name: 'Question 1', exact: true })
  await answer.fill('Whitlock')
  await expect(answer).toHaveValue('Whitlock')
})
