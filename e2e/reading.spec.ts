import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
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
    args: ['.'],
    env: { ...process.env, IELTS_DATA_DIR: dataDir }
  })
  openApps.push(app)
  const page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  return { app, page }
}

async function openTest(page: Page): Promise<void> {
  await page.evaluate(() => (window.location.hash = '#/tests/sample-academic-1'))
  await expect(page.getByRole('button', { name: 'Başla' })).toBeVisible()
}

test('imports the sample content folder into the library', async () => {
  const { app, page } = await launch()
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })
  }, sampleContent)

  await page.evaluate(() => (window.location.hash = '#/library'))
  await page.getByRole('button', { name: 'Qovluqdan idxal et' }).click()
  await expect(page.getByText(/sample/i).first()).toBeVisible()
})

test('practice mode shows the expected answer after checking', async () => {
  installSampleTest()
  const { page } = await launch()
  await openTest(page)

  await page.getByRole('button', { name: 'Başla' }).click()
  await page.getByRole('button', { name: 'Start test' }).click()

  await page.getByRole('textbox', { name: 'Question 1', exact: true }).fill('zzz')
  await page.getByRole('textbox', { name: 'Question 2', exact: true }).fill('zzz')
  await page.getByRole('button', { name: 'Check answers' }).click()

  await expect(page.getByRole('img', { name: 'Incorrect' }).first()).toBeVisible()
  await expect(page.getByText(/Correct answer:/).first()).toBeVisible()
})

test('resumes an interrupted exam with answers, flags and timer', async () => {
  installSampleTest()
  const first = await launch()
  await openTest(first.page)

  await first.page.getByRole('radio', { name: 'Real exam' }).click()
  await first.page.getByRole('button', { name: 'Başla' }).click()
  await first.page.getByRole('button', { name: 'Start test' }).click()

  await first.page.getByRole('textbox', { name: 'Question 1', exact: true }).fill('lighthouse')
  await first.page.getByRole('button', { name: /^Question 3/ }).click()
  await first.page.getByRole('checkbox', { name: 'Review' }).check()
  const timerBefore = await first.page
    .getByText(/minutes left|left$/)
    .first()
    .innerText()
  await first.page.waitForTimeout(1500)
  await first.app.close()

  const second = await launch()
  await expect(second.page.getByText('Yarımçıq imtahan var')).toBeVisible()
  await second.page.getByRole('button', { name: 'Davam et' }).click()
  await expect(second.page.getByText(/Your test was interrupted/)).toBeVisible()
  await second.page.getByRole('button', { name: 'Continue' }).click()

  await expect(second.page.getByRole('textbox', { name: 'Question 1', exact: true })).toHaveValue(
    'lighthouse'
  )
  await expect(
    second.page.getByRole('button', { name: 'Question 3, marked for review' })
  ).toBeVisible()
  const timerAfter = await second.page
    .getByText(/minutes left|left$/)
    .first()
    .innerText()
  expect(minutesOf(timerAfter)).toBeGreaterThanOrEqual(minutesOf(timerBefore) - 1)
  expect(minutesOf(timerAfter)).toBeLessThanOrEqual(minutesOf(timerBefore))
})

function minutesOf(timer: string): number {
  const minutes = timer.match(/^(\d+) minutes/)
  if (minutes) return Number(minutes[1])
  return Number(timer.slice(0, 2)) / 60
}

test('yellow on black contrast changes the exam colours', async () => {
  installSampleTest()
  const { page } = await launch()

  await page.evaluate(() => (window.location.hash = '#/settings'))
  await page.getByRole('radio', { name: 'Qara fonda sarı' }).click()
  await openTest(page)
  await page.getByRole('button', { name: 'Başla' }).click()
  await page.getByRole('button', { name: 'Start test' }).click()

  const root = page.locator('[data-exam-contrast="yellow-on-black"]')
  await expect(root).toBeVisible()
  await expect(root).toHaveCSS('background-color', 'rgb(0, 0, 0)')
  await expect(root).toHaveCSS('color', 'rgb(255, 235, 59)')
})
