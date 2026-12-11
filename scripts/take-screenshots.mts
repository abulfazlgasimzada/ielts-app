// Refreshes the README screenshots in docs/screenshots from a real run of the built app.
// Usage: npm run build && npm run screenshots
import { _electron as electron } from '@playwright/test'
import { mkdtempSync, mkdirSync, cpSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'

const outDir = 'docs/screenshots'
const data = mkdtempSync(join(tmpdir(), 'ielts-shots-'))
const installed = join(data, 'content', 'sample-academic-1')
mkdirSync(installed, { recursive: true })
cpSync('sample-content/tests/sample-academic-1', installed, { recursive: true })
writeFileSync(join(installed, '.meta.json'), JSON.stringify({ version: 1 }))

const app = await electron.launch({ args: ['.'], env: { ...process.env, IELTS_DATA_DIR: data } })
const page = await app.firstWindow()
await page.waitForTimeout(1200)

async function shot(name: string, hash?: string): Promise<void> {
  if (hash) await page.evaluate((h) => (location.hash = h), hash)
  await page.waitForTimeout(800)
  const file = join(outDir, `${name}.png`)
  await page.screenshot({ path: file })
  if (process.platform === 'darwin') execFileSync('sips', ['-Z', '1280', file], { stdio: 'ignore' })
}

await shot('home', '#/')
await shot('library', '#/library')
await shot('settings', '#/settings')
await shot('detail', '#/tests/sample-academic-1')
await page.getByRole('button', { name: /Start/ }).click()
await shot('ready')
await page.getByRole('button', { name: /Start/i }).first().click()
await shot('exam')

await app.close()
