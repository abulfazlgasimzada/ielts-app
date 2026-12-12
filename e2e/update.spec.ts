import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { startFakeRelease } from './fakeRelease'
import type { FakeRelease } from './fakeRelease'

let dataDir: string
let release: FakeRelease
let app: ElectronApplication | undefined

test.beforeEach(async () => {
  dataDir = mkdtempSync(join(tmpdir(), 'ielts-e2e-'))
  release = await startFakeRelease('9.9.9')
})

test.afterEach(async () => {
  await app?.close().catch(() => undefined)
  await release.close()
  rmSync(dataDir, { recursive: true, force: true })
})

test('a newer release shows the banner on Home and Dismiss hides it', async () => {
  app = await electron.launch({
    args: ['.'],
    env: { ...process.env, IELTS_DATA_DIR: dataDir, IELTS_RELEASES_URL: release.url }
  })
  const page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  await page.waitForSelector('html[data-splash="done"]', { state: 'attached' })
  // the dismissed version is kept in localStorage, which outlives IELTS_DATA_DIR
  await page.evaluate(() => localStorage.clear())

  // the first check runs a few seconds after start; Home asks for the result when it opens
  await expect(async () => {
    await page.reload()
    await expect(page.getByText('Version 9.9.9 is available.')).toBeVisible({ timeout: 1500 })
  }).toPass({ timeout: 20_000 })

  await page.getByRole('button', { name: 'Dismiss' }).click()
  await expect(page.getByText('Version 9.9.9 is available.')).toHaveCount(0)
  await page.evaluate(() => localStorage.clear())
})
