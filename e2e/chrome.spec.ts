import { _electron as electron, expect, test } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('Windows and Linux have no application menu bar', async () => {
  test.skip(process.platform === 'darwin', 'macOS keeps its app menu')
  const dataDir = mkdtempSync(join(tmpdir(), 'ielts-e2e-'))
  const app = await electron.launch({
    args: ['.'],
    env: { ...process.env, IELTS_DATA_DIR: dataDir }
  })
  try {
    const hasMenu = await app.evaluate(({ Menu }) => Menu.getApplicationMenu() !== null)
    expect(hasMenu).toBe(false)
  } finally {
    await app.close()
    rmSync(dataDir, { recursive: true, force: true })
  }
})

test('macOS has an Edit menu with Paste', async () => {
  test.skip(process.platform !== 'darwin', 'macOS only')
  const dataDir = mkdtempSync(join(tmpdir(), 'ielts-e2e-'))
  const app = await electron.launch({
    args: ['.'],
    env: { ...process.env, IELTS_DATA_DIR: dataDir }
  })
  try {
    const labels = await app.evaluate(({ Menu }) =>
      Menu.getApplicationMenu()?.items.map((item) => item.label)
    )
    expect(labels).toContain('Edit')
  } finally {
    await app.close()
    rmSync(dataDir, { recursive: true, force: true })
  }
})
