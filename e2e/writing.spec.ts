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
import { FAKE_KEY, startFakeGemini } from './fakeGemini'
import type { FakeGemini } from './fakeGemini'

const sampleTest = resolve('sample-content', 'tests', 'sample-academic-1')

let dataDir: string
let gemini: FakeGemini
const openApps: ElectronApplication[] = []

test.beforeEach(async () => {
  dataDir = mkdtempSync(join(tmpdir(), 'ielts-e2e-'))
  gemini = await startFakeGemini()
  const dest = join(dataDir, 'content', 'sample-academic-1')
  mkdirSync(dest, { recursive: true })
  cpSync(sampleTest, dest, { recursive: true })
  writeFileSync(join(dest, '.meta.json'), JSON.stringify({ version: 1 }))
})

test.afterEach(async () => {
  await Promise.all(openApps.splice(0).map((app) => app.close().catch(() => undefined)))
  await gemini.close()
  rmSync(dataDir, { recursive: true, force: true })
})

async function launch(): Promise<{ app: ElectronApplication; page: Page }> {
  const app = await electron.launch({
    args: ['.'],
    env: {
      ...process.env,
      IELTS_DATA_DIR: dataDir,
      IELTS_GEMINI_URL: gemini.url,
      // safeStorage may be missing or ask for the keychain on a test machine, see plainBox.ts
      IELTS_E2E_PLAIN_KEYS: '1'
    }
  })
  openApps.push(app)
  const page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  await page.waitForSelector('html[data-splash="done"]', { state: 'attached' })
  return { app, page }
}

function essay(words: number): string {
  return Array.from({ length: words }, (_, i) => `word${i}`).join(' ')
}

async function openWriting(page: Page, exam: boolean): Promise<void> {
  await page.evaluate(() => (window.location.hash = '#/tests/sample-academic-1'))
  await page.getByRole('radio', { name: 'Writing' }).click()
  if (exam) await page.getByRole('radio', { name: 'Real exam' }).click()
  else await page.getByRole('radio', { name: 'Practice' }).click()
}

async function addKey(page: Page): Promise<void> {
  await page.evaluate(() => (window.location.hash = '#/settings'))
  await page.getByLabel('Gemini API key').fill(FAKE_KEY)
  await page.getByRole('button', { name: 'Save key' }).click()
  // the one-time explanation only appears on the first save in this profile
  const dialog = page.getByRole('dialog')
  if (await dialog.isVisible({ timeout: 1000 }).catch(() => false)) {
    await dialog.getByRole('button', { name: 'Save key' }).click()
  }
  await expect(page.getByText('Key saved')).toBeVisible()
}

function savedEssay(task: string): string {
  const dir = join(dataDir, 'attempts')
  if (!existsSync(dir)) return ''
  for (const name of readdirSync(dir)) {
    const { session } = JSON.parse(readFileSync(join(dir, name), 'utf8'))
    if (session.section === 'writing') return session.responses?.[task] ?? ''
  }
  return ''
}

function savedRemainingMs(): number | null {
  const dir = join(dataDir, 'attempts')
  if (!existsSync(dir)) return null
  for (const name of readdirSync(dir)) {
    const { session } = JSON.parse(readFileSync(join(dir, name), 'utf8'))
    if (session.section === 'writing') return session.remainingMs
  }
  return null
}

test('practice Task 2: finish, add a key and grade the essay', async () => {
  const { page } = await launch()
  await openWriting(page, false)
  await page.getByRole('checkbox', { name: /Task 1/ }).uncheck()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.getByRole('button', { name: 'Start test' }).click()

  await page.getByRole('textbox', { name: 'Your answer for Task 2' }).fill(essay(260))
  await expect(page.getByText('Words: 260')).toBeVisible()
  await page.getByRole('button', { name: 'Finish' }).click()
  const confirm = page.getByRole('dialog')
  if (await confirm.isVisible().catch(() => false)) await confirm.getByRole('button').last().click()

  await expect(page.getByRole('button', { name: 'Grade with Gemini' })).toBeVisible()
  const resultsHash = new URL(page.url()).hash
  await addKey(page)
  await page.evaluate((hash) => (window.location.hash = hash), resultsHash)
  await page.getByRole('button', { name: 'Grade with Gemini' }).click()

  await expect(page.getByText('Task response', { exact: true })).toBeVisible()
  await expect(page.getByText('Coherence and cohesion')).toBeVisible()
  await expect(page.getByText('Lexical resource')).toBeVisible()
  await expect(page.getByText('Grammatical range and accuracy')).toBeVisible()
  await expect(page.getByText('Task band 7')).toBeVisible()
})

test('exam resumes with the same text and the clock not reset', async () => {
  const first = await launch()
  await openWriting(first.page, true)
  await first.page.getByRole('button', { name: 'Start', exact: true }).click()
  await first.page.getByRole('button', { name: 'Start test' }).click()

  const text = 'The chart shows visitors to three museums over ten years'
  await first.page.getByRole('textbox', { name: 'Your answer for Task 1' }).fill(text)
  await expect.poll(() => savedEssay('1'), { timeout: 15_000 }).toBe(text)
  await first.page.waitForTimeout(3000)
  await expect.poll(() => savedRemainingMs() ?? 0, { timeout: 15_000 }).toBeLessThan(3_598_000)
  const remaining = savedRemainingMs() as number
  await first.app.close()

  const second = await launch()
  await expect(second.page.getByText('You have an unfinished test')).toBeVisible()
  await second.page.getByRole('button', { name: 'Continue' }).click()
  const box = second.page.getByRole('textbox', { name: 'Your answer for Task 1' })
  await expect(box).toHaveValue(text)
  // a reset clock would be back at the full 3_600_000 ms
  await expect
    .poll(() => savedRemainingMs() as number, { timeout: 15_000 })
    .toBeLessThanOrEqual(remaining)
  expect(savedRemainingMs() as number).toBeGreaterThan(remaining - 20_000)
})

test('a 429 shows the quota message and Try again works', async () => {
  const { page } = await launch()
  await addKey(page)
  await openWriting(page, false)
  await page.getByRole('checkbox', { name: /Task 1/ }).uncheck()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.getByRole('button', { name: 'Start test' }).click()
  await page.getByRole('textbox', { name: 'Your answer for Task 2' }).fill(essay(260))
  await page.getByRole('button', { name: 'Finish' }).click()
  const confirm = page.getByRole('dialog')
  if (await confirm.isVisible().catch(() => false)) await confirm.getByRole('button').last().click()

  gemini.failNextGrade()
  await page.getByRole('button', { name: 'Grade with Gemini' }).click()
  await expect(page.getByRole('alert')).toContainText('free limit')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('Task band 7')).toBeVisible()
  expect(gemini.gradeCalls()).toBe(2)
})

test('exam blocks pasting text from outside', async () => {
  const { app, page } = await launch()
  await openWriting(page, true)
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.getByRole('button', { name: 'Start test' }).click()

  const box = page.getByRole('textbox', { name: 'Your answer for Task 1' })
  await box.fill('Start ')
  await app.evaluate(({ clipboard }) => clipboard.writeText('copied from a website'))
  await box.press(process.platform === 'darwin' ? 'Meta+V' : 'Control+V')
  await page.waitForTimeout(300)
  await expect(box).toHaveValue('Start ')
})
