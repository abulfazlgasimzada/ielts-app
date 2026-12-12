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

async function openTest(page: Page): Promise<void> {
  await page.evaluate(() => (window.location.hash = '#/tests/sample-academic-1'))
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible()
}

test('imports the sample content folder into the library', async () => {
  const { app, page } = await launch()
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })
  }, sampleContent)

  await page.evaluate(() => (window.location.hash = '#/library'))
  await page.getByRole('button', { name: 'Import folder' }).click()
  await expect(
    page.locator('a[href="#/tests/sample-academic-1"]', { hasText: 'Sample Academic Test 1' })
  ).toBeVisible()
  expect(existsSync(join(dataDir, 'content', 'sample-academic-1', 'test.json'))).toBe(true)
})

test('practice mode shows the expected answer after checking', async () => {
  installSampleTest()
  const { page } = await launch()
  await openTest(page)

  await page.getByRole('button', { name: 'Start', exact: true }).click()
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
  await first.page.getByRole('button', { name: 'Start', exact: true }).click()
  await first.page.getByRole('button', { name: 'Start test' }).click()

  await first.page.getByRole('textbox', { name: 'Question 1', exact: true }).fill('lighthouse')
  await first.page.getByRole('button', { name: /^Question 3/ }).click()
  await first.page.getByRole('checkbox', { name: 'Review' }).check()
  const saved = await waitForSavedAttempt()
  await first.page.getByTestId('exam-timer').waitFor()
  await first.app.close()

  const second = await launch()
  await expect(second.page.getByText('You have an unfinished test')).toBeVisible()
  await second.page.getByRole('button', { name: 'Continue' }).click()
  await expect(second.page.getByText(/Your test was interrupted/)).toBeVisible()
  await second.page.getByRole('button', { name: 'Continue' }).click()

  await expect(second.page.getByRole('textbox', { name: 'Question 1', exact: true })).toHaveValue(
    'lighthouse'
  )
  await expect(
    second.page.getByRole('button', { name: 'Question 3, marked for review' })
  ).toBeVisible()
  const displayedMs = timerToMs(await second.page.getByTestId('exam-timer').innerText())
  expect(Math.abs(displayedMs - saved.remainingMs)).toBeLessThanOrEqual(60_000)
})

type SavedAttempt = { remainingMs: number }

async function waitForSavedAttempt(): Promise<SavedAttempt> {
  const dir = join(dataDir, 'attempts')
  let found: SavedAttempt | undefined
  await expect
    .poll(() => {
      if (!existsSync(dir)) return false
      for (const name of readdirSync(dir)) {
        const { session } = JSON.parse(readFileSync(join(dir, name), 'utf8'))
        const answered = JSON.stringify(session.responses).includes('lighthouse')
        if (answered && session.flagged.includes(3)) {
          found = { remainingMs: session.remainingMs }
          return true
        }
      }
      return false
    })
    .toBe(true)
  return found as SavedAttempt
}

function timerToMs(text: string): number {
  const minutes = text.match(/^(\d+) minutes left$/)
  if (minutes) return Number(minutes[1]) * 60_000
  const clock = text.match(/^(\d{2}):(\d{2}) left$/)
  if (!clock) throw new Error(`Unexpected timer text: ${text}`)
  return (Number(clock[1]) * 60 + Number(clock[2])) * 1000
}

test('yellow on black contrast changes the exam colours', async () => {
  installSampleTest()
  const { page } = await launch()

  await page.evaluate(() => (window.location.hash = '#/settings'))
  await page.getByRole('radio', { name: 'Yellow on black' }).click()
  await openTest(page)
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.getByRole('button', { name: 'Start test' }).click()

  const root = page.locator('[data-exam-contrast="yellow-on-black"]')
  await expect(root).toBeVisible()
  await expect(root).toHaveCSS('background-color', 'rgb(0, 0, 0)')
  await expect(root).toHaveCSS('color', 'rgb(255, 235, 59)')
})
