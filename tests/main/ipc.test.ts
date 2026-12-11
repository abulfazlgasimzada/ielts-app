import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ ipcMain: { handle: vi.fn() } }))
vi.mock('../../src/main/content/updater', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/main/content/updater')>()),
  fetchManifest: vi.fn(),
  installEntries: vi.fn()
}))

import type { ManifestEntry } from '../../src/shared/content/schema'
import { createHandlers, type Handlers } from '../../src/main/ipc'
import { fetchManifest, installEntries } from '../../src/main/content/updater'
import { CH } from '../../src/shared/ipc'
import { DEFAULT_SETTINGS } from '../../src/shared/settings'

const entry = (id: string): ManifestEntry => ({
  id,
  title: id,
  kind: 'academic',
  sections: [],
  version: 1,
  files: []
})

function setup(): { deps: ReturnType<typeof makeDeps>; handlers: Handlers } {
  const deps = makeDeps()
  return { deps, handlers: createHandlers(deps as never) }
}

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
function makeDeps() {
  const deps = {
    settings: {
      get: vi.fn(async () => DEFAULT_SETTINGS),
      set: vi.fn(async () => DEFAULT_SETTINGS)
    },
    attempts: { save: vi.fn() },
    content: { getTest: vi.fn(), listInstalled: vi.fn(async () => []) },
    fetch: vi.fn(),
    pickFolder: vi.fn(),
    sendProgress: vi.fn(),
    appVersion: () => '1.0.0',
    openExternal: vi.fn(async () => {})
  }
  return deps
}

describe('ipc handlers', () => {
  it('opens only github.com/wdest links externally', async () => {
    const { handlers, deps } = setup()
    await handlers[CH.appOpenExternal]('https://github.com/wdest/ielts-app')
    expect(deps.openExternal).toHaveBeenCalledWith('https://github.com/wdest/ielts-app')
    await expect(handlers[CH.appOpenExternal]('https://evil.example/')).rejects.toThrow()
    await expect(handlers[CH.appOpenExternal]('https://github.com/wdest.evil/x')).rejects.toThrow()
    expect(deps.openExternal).toHaveBeenCalledTimes(1)
  })

  it('rejects a non-object attempt', async () => {
    const { handlers, deps } = setup()
    await expect(handlers[CH.attemptsSave]('nope')).rejects.toThrow()
    expect(deps.attempts.save).not.toHaveBeenCalled()
  })

  it('rejects a path-like test id', async () => {
    const { handlers, deps } = setup()
    await expect(handlers[CH.contentGetTest]('../x')).rejects.toThrow()
    expect(deps.content.getTest).not.toHaveBeenCalled()
  })

  it('installs only the requested entries and reports unknown ids', async () => {
    const { handlers } = setup()
    vi.mocked(fetchManifest).mockResolvedValue({
      formatVersion: 1,
      tests: [entry('ok'), entry('other')]
    } as never)
    vi.mocked(installEntries).mockResolvedValue({ installed: ['ok'], failed: [] })
    const report = await handlers[CH.contentInstall](['ok', 'gone'])
    expect(vi.mocked(installEntries).mock.calls[0][1].map((e) => e.id)).toEqual(['ok'])
    expect(report).toEqual({
      installed: ['ok'],
      failed: [{ id: 'gone', error: 'Not found in content source' }]
    })
  })

  it('rejects empty or malformed install ids', async () => {
    const { handlers } = setup()
    await expect(handlers[CH.contentInstall]([])).rejects.toThrow()
    await expect(handlers[CH.contentInstall](['Bad/Id'])).rejects.toThrow()
  })

  it('rejects a non-https manifest url', async () => {
    const { handlers } = setup()
    await expect(
      handlers[CH.settingsSet]({ contentManifestUrl: 'http://x.test/m.json' })
    ).rejects.toThrow()
  })

  it('rejects a malformed attempt id on get and remove', async () => {
    const { handlers } = setup()
    await expect(handlers[CH.attemptsGet]('../x')).rejects.toThrow()
    await expect(handlers[CH.attemptsRemove]('a/b')).rejects.toThrow()
  })

  it('dedupes install ids and caps the list size', async () => {
    const { handlers } = setup()
    vi.mocked(fetchManifest).mockResolvedValue({ formatVersion: 1, tests: [entry('ok')] } as never)
    vi.mocked(installEntries).mockResolvedValue({ installed: ['ok'], failed: [] })
    const report = (await handlers[CH.contentInstall](['ok', 'ok'])) as { failed: unknown[] }
    expect(report.failed).toEqual([])
    const tooMany = Array.from({ length: 201 }, (_, n) => `t${n}`)
    await expect(handlers[CH.contentInstall](tooMany)).rejects.toThrow()
  })
})
