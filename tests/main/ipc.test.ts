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

const KEY = 'AIzaSy-test-key-0123456789abcdef'

const criterion = { band: 6.5, comment: 'fine' }
const replyBody = {
  candidates: [
    {
      finishReason: 'STOP',
      content: {
        parts: [
          {
            text: JSON.stringify({
              taskResponse: criterion,
              coherence: criterion,
              lexical: criterion,
              grammar: criterion,
              strengths: ['clear'],
              improvements: ['more range']
            })
          }
        ]
      }
    }
  ]
}
const okJson = (body: unknown): { ok: true; status: number; json: () => Promise<unknown> } => ({
  ok: true,
  status: 200,
  json: async () => body
})
const modelList = {
  models: [{ name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] }]
}

const essay = Array.from({ length: 30 }, (_, n) => `word${n}`).join(' ')
const attemptWith = (status: string, text: string): Record<string, unknown> => ({
  id: 'a1',
  testId: 't1',
  section: 'writing',
  session: { status, responses: { '2': text } }
})
const writingTest = {
  kind: 'academic',
  writing: {
    tasks: [
      {
        id: 'w2',
        number: 2,
        title: 'Task 2',
        minWords: 250,
        prompt: [{ id: 'p', type: 'paragraph', text: 'Discuss both views.' }]
      }
    ]
  }
}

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
    attempts: { save: vi.fn(), get: vi.fn() },
    content: {
      getTest: vi.fn(),
      listInstalled: vi.fn(async () => []),
      resolveAsset: vi.fn(() => null)
    },
    http: vi.fn(),
    keys: {
      has: vi.fn(async () => true),
      get: vi.fn(async () => KEY as string | null),
      set: vi.fn(async () => {}),
      remove: vi.fn(async () => {})
    },
    fetch: vi.fn(),
    pickFolder: vi.fn(),
    sendProgress: vi.fn(),
    appVersion: () => '1.0.0',
    latestRelease: () => ({ version: '1.1.0', url: 'https://github.com/abulfazlgasimzada/ielts-app/releases' }),
    recheckUpdates: vi.fn(),
    openExternal: vi.fn(async () => {})
  }
  return deps
}

describe('ipc handlers', () => {
  it('opens only github.com/abulfazlgasimzada links externally', async () => {
    const { handlers, deps } = setup()
    await handlers[CH.appOpenExternal]('https://github.com/abulfazlgasimzada/ielts-app')
    expect(deps.openExternal).toHaveBeenCalledWith('https://github.com/abulfazlgasimzada/ielts-app')
    await expect(handlers[CH.appOpenExternal]('https://evil.example/')).rejects.toThrow()
    await expect(handlers[CH.appOpenExternal]('https://github.com/abulfazlgasimzada.evil/x')).rejects.toThrow()
    await expect(handlers[CH.appOpenExternal]('https://github.com/wdest/ielts-app')).rejects.toThrow()
    expect(deps.openExternal).toHaveBeenCalledTimes(1)
  })

  it('refuses github links that leave /abulfazlgasimzada/', async () => {
    const { handlers, deps } = setup()
    await expect(
      handlers[CH.appOpenExternal]('https://github.com/abulfazlgasimzada/../evil/x')
    ).rejects.toThrow()
    await expect(
      handlers[CH.appOpenExternal]('https://github.com@evil.example/abulfazlgasimzada/x')
    ).rejects.toThrow()
    await expect(handlers[CH.appOpenExternal]('http://github.com/abulfazlgasimzada/x')).rejects.toThrow()
    await expect(handlers[CH.appOpenExternal]('not a url')).rejects.toThrow()
    expect(deps.openExternal).not.toHaveBeenCalled()
  })

  it('hides the cached release while checkAppUpdates is off', async () => {
    const { handlers, deps } = setup()
    expect(await handlers[CH.appLatestRelease]()).not.toBeNull()
    deps.settings.get.mockResolvedValue({ ...DEFAULT_SETTINGS, checkAppUpdates: false })
    expect(await handlers[CH.appLatestRelease]()).toBeNull()
  })

  it('checks again when checkAppUpdates is switched on', async () => {
    const { handlers, deps } = setup()
    deps.settings.get.mockResolvedValue({ ...DEFAULT_SETTINGS, checkAppUpdates: false })
    deps.settings.set.mockResolvedValue({ ...DEFAULT_SETTINGS, checkAppUpdates: true })
    await handlers[CH.settingsSet]({ checkAppUpdates: true })
    expect(deps.recheckUpdates).toHaveBeenCalledTimes(1)
    deps.settings.get.mockResolvedValue({ ...DEFAULT_SETTINGS, checkAppUpdates: true })
    await handlers[CH.settingsSet]({ candidateName: 'Sam' })
    expect(deps.recheckUpdates).toHaveBeenCalledTimes(1)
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

  describe('gemini', () => {
    function ready(text = essay): ReturnType<typeof setup> {
      const ctx = setup()
      vi.mocked(ctx.deps.attempts.get).mockResolvedValue(attemptWith('submitted', text) as never)
      ctx.deps.content.getTest.mockResolvedValue(writingTest as never)
      ctx.deps.settings.get.mockResolvedValue({ ...DEFAULT_SETTINGS, geminiModel: 'gemini-x' })
      ctx.deps.http.mockResolvedValue(okJson(replyBody) as never)
      return ctx
    }

    it('refuses to grade an attempt that is not submitted', async () => {
      const { handlers, deps } = setup()
      vi.mocked(deps.attempts.get).mockResolvedValue(attemptWith('running', essay) as never)
      expect(await handlers[CH.geminiGrade]('a1', 2)).toEqual({ ok: false, error: 'not-submitted' })
      expect(deps.http).not.toHaveBeenCalled()
    })

    it('refuses a very short essay without calling Gemini', async () => {
      const { handlers, deps } = ready('just ten words here, nothing more to see ok')
      expect(await handlers[CH.geminiGrade]('a1', 2)).toEqual({ ok: false, error: 'too-short' })
      expect(deps.http).not.toHaveBeenCalled()
    })

    it('reports a missing key', async () => {
      const { handlers, deps } = ready()
      deps.keys.get.mockResolvedValue(null)
      expect(await handlers[CH.geminiGrade]('a1', 2)).toEqual({ ok: false, error: 'no-key' })
      expect(deps.http).not.toHaveBeenCalled()
    })

    it('saves the grade into the attempt', async () => {
      const { handlers, deps } = ready()
      const result = (await handlers[CH.geminiGrade]('a1', 2)) as { ok: boolean }
      expect(result.ok).toBe(true)
      const saved = vi.mocked(deps.attempts.save).mock.calls[0][0] as {
        grades: Record<string, { model: string; wordCount: number }>
      }
      expect(saved.grades['2'].model).toBe('gemini-x')
      expect(saved.grades['2'].wordCount).toBe(30)
    })

    it('sends one request for two parallel calls', async () => {
      const { handlers, deps } = ready()
      const [a, b] = await Promise.all([
        handlers[CH.geminiGrade]('a1', 2),
        handlers[CH.geminiGrade]('a1', 2)
      ])
      expect(deps.http).toHaveBeenCalledTimes(1)
      expect(a).toEqual(b)
    })

    it('keeps both grades when two tasks finish together', async () => {
      const { handlers, deps } = ready()
      let stored: Record<string, unknown> = {
        ...attemptWith('submitted', essay),
        session: { status: 'submitted', responses: { '1': essay, '2': essay } }
      }
      vi.mocked(deps.attempts.get).mockImplementation(async () => structuredClone(stored) as never)
      vi.mocked(deps.attempts.save).mockImplementation((async (a: Record<string, unknown>) => {
        await new Promise((r) => setTimeout(r, 10))
        stored = a
      }) as never)
      deps.content.getTest.mockResolvedValue({
        ...writingTest,
        writing: {
          tasks: [
            ...writingTest.writing.tasks,
            { ...writingTest.writing.tasks[0], id: 'w1', number: 1 }
          ]
        }
      } as never)
      await Promise.all([handlers[CH.geminiGrade]('a1', 1), handlers[CH.geminiGrade]('a1', 2)])
      const grades = stored.grades as Record<string, unknown>
      expect(grades['1']).toBeDefined()
      expect(grades['2']).toBeDefined()
    })

    it('does not store a key the API rejects', async () => {
      const { handlers, deps } = setup()
      deps.http.mockResolvedValue({ ok: false, status: 403, json: async () => ({}) } as never)
      expect(await handlers[CH.geminiSetKey](KEY)).toEqual({ ok: false, error: 'invalid-key' })
      expect(deps.keys.set).not.toHaveBeenCalled()
    })

    it('stores a good key and the picked model', async () => {
      const { handlers, deps } = setup()
      deps.http.mockResolvedValue(okJson(modelList) as never)
      expect(await handlers[CH.geminiSetKey](`  ${KEY}  `)).toEqual({ ok: true })
      expect(deps.keys.set).toHaveBeenCalledWith(KEY)
      expect(deps.settings.set).toHaveBeenCalledWith({ geminiModel: 'gemini-2.5-flash' })
    })

    it('only picks model names the setting accepts', async () => {
      const { handlers, deps } = setup()
      const body = {
        models: [
          { name: 'models/Bad Flash!', supportedGenerationMethods: ['generateContent'] },
          { name: 'models/gemini-2.0-flash', supportedGenerationMethods: ['generateContent'] }
        ]
      }
      deps.http.mockResolvedValue(okJson(body) as never)
      await handlers[CH.geminiSetKey](KEY)
      expect(deps.settings.set).toHaveBeenCalledWith({ geminiModel: 'gemini-2.0-flash' })
    })

    it('grades without the image when it cannot be read', async () => {
      const { handlers, deps } = ready()
      deps.content.getTest.mockResolvedValue({
        ...writingTest,
        writing: {
          tasks: [
            {
              ...writingTest.writing.tasks[0],
              prompt: [{ id: 'i', type: 'image', src: 'images/a.png', alt: '' }]
            }
          ]
        }
      } as never)
      deps.content.resolveAsset.mockReturnValue('/nonexistent/dir/a.png' as never)
      const result = (await handlers[CH.geminiGrade]('a1', 2)) as { ok: boolean }
      expect(result.ok).toBe(true)
      expect(JSON.stringify(deps.http.mock.calls[0][1].body)).not.toContain('inlineData')
    })

    it('rejects a key of the wrong size', async () => {
      const { handlers } = setup()
      await expect(handlers[CH.geminiSetKey]('short')).rejects.toThrow()
    })

    it('rejects a malformed model name', async () => {
      const { handlers } = setup()
      await expect(handlers[CH.settingsSet]({ geminiModel: 'Bad Model!' })).rejects.toThrow()
    })

    it('never puts the key into results or errors', async () => {
      const { handlers, deps } = ready()
      const seen: string[] = []
      const record = async (run: () => Promise<unknown>): Promise<void> => {
        try {
          seen.push(JSON.stringify(await run()))
        } catch (err) {
          seen.push(String(err), (err as Error).stack ?? '')
        }
      }
      await record(() => handlers[CH.geminiStatus]())
      await record(() => handlers[CH.geminiModels]())
      await record(() => handlers[CH.geminiGrade]('a1', 2))
      deps.http.mockRejectedValue(new Error(`boom ${KEY}`))
      await record(() => handlers[CH.geminiGrade]('a1', 2))
      await record(() => handlers[CH.geminiModels]())
      await record(() => handlers[CH.geminiSetKey](KEY))
      deps.keys.set.mockRejectedValue(new Error(`disk ${KEY}`))
      deps.http.mockResolvedValue(okJson(modelList) as never)
      await record(() => handlers[CH.geminiSetKey](KEY))
      await record(() => handlers[CH.geminiRemoveKey]())
      expect(seen.length).toBeGreaterThan(7)
      expect(seen.join('\n')).not.toContain(KEY)
    })
  })
})
