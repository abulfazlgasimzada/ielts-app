import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const sampleTest = resolve('sample-content', 'tests', 'sample-academic-1')

let dataDir: string
const openApps: ElectronApplication[] = []

test.beforeEach(() => {
  dataDir = mkdtempSync(join(tmpdir(), 'ielts-e2e-'))
  const dest = join(dataDir, 'content', 'sample-academic-1')
  mkdirSync(dest, { recursive: true })
  cpSync(sampleTest, dest, { recursive: true })
  writeFileSync(join(dest, '.meta.json'), JSON.stringify({ version: 1 }))
})

test.afterEach(async () => {
  await Promise.all(openApps.splice(0).map((app) => app.close().catch(() => undefined)))
  rmSync(dataDir, { recursive: true, force: true })
})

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

async function openExam(page: Page, section: 'Reading' | 'Listening'): Promise<void> {
  await page.evaluate(() => (window.location.hash = '#/tests/sample-academic-1'))
  await page.getByRole('radio', { name: section }).click()
  await page.getByRole('radio', { name: 'Real exam' }).click()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.getByRole('button', { name: 'Start test' }).click()
}

async function submit(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Submit' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Submit' }).click()
}

test('history charts two finished exams, lists them and links the mistakes', async () => {
  const { page } = await launch()
  await page.evaluate(() => (window.location.hash = '#/history'))
  await expect(
    page.getByText('No results yet. Finish a test to see your progress here.')
  ).toBeVisible()

  await openExam(page, 'Reading')
  await page.getByRole('textbox', { name: 'Question 1', exact: true }).fill('zzz')
  await submit(page)
  await expect(page.getByText(/^Band/).first()).toBeVisible()

  await openExam(page, 'Listening')
  await page.getByRole('button', { name: 'Play sound' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('textbox', { name: 'Question 1', exact: true }).fill('Whitlock')
  await page.getByRole('textbox', { name: 'Question 2', exact: true }).fill('Smith')
  await submit(page)
  await expect(page.getByText(/^Band/).first()).toBeVisible()

  await page.evaluate(() => (window.location.hash = '#/history'))
  const chart = page.getByRole('group', { name: 'Band chart' })
  await expect(chart.getByRole('img', { name: /^Reading · .* · Band / })).toHaveCount(1)
  await expect(chart.getByRole('img', { name: /^Listening · .* · Band / })).toHaveCount(1)

  await page.getByRole('switch', { name: 'Show as table' }).click()
  const table = page.getByRole('table', { name: 'Band history' })
  await expect(table.getByRole('row')).toHaveCount(3)
  await expect(table.getByRole('cell', { name: 'Reading' })).toBeVisible()
  await expect(table.getByRole('cell', { name: 'Listening' })).toBeVisible()

  await page.getByRole('radio', { name: 'Listening' }).click()
  await expect(table.getByRole('row')).toHaveCount(2)
  await page.getByRole('radio', { name: 'All' }).click()

  const mistake = page.getByRole('link', { name: /^Q2 You: Smith Correct: Hartley/ })
  await expect(mistake).toBeVisible()
  await mistake.click()
  await expect(page).toHaveURL(/#\/results\//)
  await expect(page.getByText(/Score by (passage|part)/)).toBeVisible()
})
