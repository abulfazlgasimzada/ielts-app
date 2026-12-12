import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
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
    args: ['.', '--autoplay-policy=no-user-gesture-required'],
    env: {
      ...process.env,
      IELTS_DATA_DIR: dataDir,
      IELTS_GEMINI_URL: gemini.url,
      IELTS_E2E_PLAIN_KEYS: '1'
    }
  })
  openApps.push(app)
  const page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  await page.waitForSelector('html[data-splash="done"]', { state: 'attached' })
  return { app, page }
}

async function addKey(page: Page): Promise<void> {
  await page.evaluate(() => (window.location.hash = '#/settings'))
  await page.getByLabel('Gemini API key').fill(FAKE_KEY)
  await page.getByRole('button', { name: 'Save key' }).click()
  const dialog = page.getByRole('dialog')
  if (await dialog.isVisible({ timeout: 1000 }).catch(() => false)) {
    await dialog.getByRole('button', { name: 'Save key' }).click()
  }
  await expect(page.getByText('Key saved')).toBeVisible()
}

async function submit(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Submit' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Submit' }).click()
}

test('full exam: Listening, Reading, Writing, then the overall band after grading', async () => {
  const first = await launch()
  await first.page.evaluate(() => (window.location.hash = '#/tests/sample-academic-1'))
  await first.page.getByRole('button', { name: 'Start full exam' }).click()

  // Listening, handed in early
  await first.page.getByRole('button', { name: 'Start test' }).click()
  await first.page.getByRole('button', { name: 'Play sound' }).click()
  await first.page.getByRole('button', { name: 'Continue' }).click()
  await first.page.getByRole('textbox', { name: 'Question 1', exact: true }).fill('Whitlock')
  await submit(first.page)

  await expect(first.page.getByRole('heading', { name: 'Listening is finished.' })).toBeVisible()
  await expect(first.page.getByText('Next: Reading · 60 minutes · 40 questions')).toBeVisible()
  await expect(first.page.getByText(/^Band/)).toHaveCount(0)
  await first.app.close()

  // closing the app between sections keeps the full exam pending
  const second = await launch()
  await expect(second.page.getByText(/Continue full exam · .* · next: Reading/)).toBeVisible()
  await second.page.getByRole('button', { name: 'Continue full exam' }).click()
  await second.page.getByRole('button', { name: 'Start Reading' }).click()
  await second.page.getByRole('button', { name: 'Start test' }).click()
  await second.page.getByRole('textbox', { name: 'Question 1', exact: true }).fill('lighthouse')
  await submit(second.page)

  await expect(second.page.getByRole('heading', { name: 'Reading is finished.' })).toBeVisible()
  await second.page.getByRole('button', { name: 'Start Writing' }).click()
  await second.page.getByRole('button', { name: 'Start test' }).click()
  const words = (n: number): string => Array.from({ length: n }, (_, i) => `word${i}`).join(' ')
  await second.page.getByRole('textbox', { name: 'Your answer for Task 1' }).fill(words(170))
  await second.page.getByRole('button', { name: 'Part 2' }).click()
  await second.page.getByRole('textbox', { name: 'Your answer for Task 2' }).fill(words(260))
  await submit(second.page)

  // three rows, Writing still to grade, so no overall band yet
  await expect(second.page.getByText('Full exam results')).toBeVisible()
  await expect(second.page.getByRole('listitem').filter({ hasText: 'Listening' })).toBeVisible()
  await expect(second.page.getByRole('listitem').filter({ hasText: 'Reading' })).toBeVisible()
  await expect(second.page.getByText('Grade Writing to see the overall band')).toBeVisible()

  await addKey(second.page)
  await second.page.evaluate(() => (window.location.hash = '#/history'))
  await second.page.getByRole('link', { name: /^Full exam · / }).click()
  await second.page.getByRole('link', { name: 'Grade Writing' }).click()

  // both tasks are graded one after the other by the fake Gemini
  const grade = second.page.getByRole('button', { name: 'Grade with Gemini' })
  await grade.first().click()
  await expect(second.page.getByText('Task band 7').first()).toBeVisible()
  await grade.first().click()
  await expect(second.page.getByText(/^Writing band/)).toBeVisible()

  await second.page.evaluate(() => (window.location.hash = '#/history'))
  await second.page.getByRole('link', { name: /^Full exam · / }).click()
  await expect(second.page.getByText('Estimated overall (without Speaking)')).toBeVisible()
  await expect(second.page.getByRole('link', { name: /Detailed results/ })).toHaveCount(3)
})
