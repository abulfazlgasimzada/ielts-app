import { ipcMain } from 'electron'
import { z } from 'zod'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { attemptSchema, type Attempt } from '../shared/attempts'
import { MIN_WORDS_TO_GRADE } from '../shared/config'
import { MODEL_NAME_PATTERN } from '../shared/gemini'
import { countEssayWords, type WritingGrade } from '../shared/writing'
import { CH, type InstallProgress } from '../shared/ipc'
import type { AttemptStore } from './attempts/store'
import type { ContentStore } from './content/store'
import { diffManifest, fetchManifest, installEntries, type FetchLike } from './content/updater'
import { GeminiFailure, gradeEssay, listModels, pickModel } from './gemini/client'
import type { HttpLike } from './http'
import type { LatestRelease } from './appUpdate'
import type { KeyStore } from './gemini/keyStore'
import type { SettingsStore } from './settings/store'

export type HandlerDeps = {
  settings: SettingsStore
  attempts: AttemptStore
  content: ContentStore
  fetch: FetchLike
  pickFolder: () => Promise<string | null>
  sendProgress: (progress: InstallProgress) => void
  appVersion: () => string
  openExternal: (url: string) => Promise<void>
  http: HttpLike
  latestRelease: () => LatestRelease | null
  recheckUpdates: () => void
  keys: KeyStore
  geminiBaseUrl?: string
}

export type Handlers = Record<string, (...args: unknown[]) => Promise<unknown>>

const idSchema = z.string().regex(/^[a-z0-9-]+$/)
const attemptIdSchema = z.string().regex(/^[A-Za-z0-9-]{1,64}$/)
const externalUrlSchema = z.string().refine((value) => {
  try {
    const url = new URL(value)
    // the URL parser has already resolved any ../ segments in the path
    return url.origin === 'https://github.com' && url.pathname.startsWith('/abulfazlgasimzada/')
  } catch {
    return false
  }
}, 'must be a github.com/abulfazlgasimzada link')
const apiKeySchema = z.string().trim().min(20).max(200)
const taskSchema = z.union([z.literal(1), z.literal(2)])
const idListSchema = z.array(idSchema).nonempty().max(200)

const settingsPatchSchema = z
  .object({
    contentManifestUrl: z
      .string()
      .url()
      .refine((url) => new URL(url).protocol === 'https:', 'must be an https URL'),
    examFontScale: z.enum(['standard', 'large', 'extra-large']),
    examContrast: z.enum(['match-app', 'black-on-white', 'white-on-black', 'yellow-on-black']),
    candidateName: z.string(),
    audioVolume: z.number().min(0).max(1),
    geminiModel: z.string().max(80).regex(MODEL_NAME_PATTERN),
    checkAppUpdates: z.boolean()
  })
  .partial()
  .strict()

const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp'
}

type GradeResult =
  | { ok: true; grade: WritingGrade }
  | { ok: false; error: GeminiFailure['code'] | 'no-key' | 'too-short' | 'not-submitted' }

export function createHandlers(deps: HandlerDeps): Handlers {
  const { settings, attempts, content } = deps

  async function manifestUrl(): Promise<string> {
    return (await settings.get()).contentManifestUrl
  }

  const options = { baseUrl: deps.geminiBaseUrl }
  const running = new Map<string, Promise<GradeResult>>()

  const usable = (names: string[]): string[] => names.filter((n) => MODEL_NAME_PATTERN.test(n))

  async function chosenModel(key: string): Promise<string> {
    const set = (await settings.get()).geminiModel
    if (set !== '') return set
    const picked = pickModel(usable(await listModels(deps.http, key, options)))
    if (picked === null) throw new GeminiFailure('model')
    return picked
  }

  // one save at a time per attempt, so the second grade reloads after the first is stored
  const saveQueue = new Map<string, Promise<void>>()

  function saveGrade(attemptId: string, task: 1 | 2, grade: WritingGrade): Promise<void> {
    const run = async (): Promise<void> => {
      // the student may have changed the attempt while we waited, so load it again
      const latest: Attempt | null = await attempts.get(attemptId)
      if (latest) {
        await attempts.save({ ...latest, grades: { ...latest.grades, [String(task)]: grade } })
      }
    }
    const tail = (saveQueue.get(attemptId) ?? Promise.resolve()).then(run, run)
    const settled = tail.catch(() => {})
    saveQueue.set(attemptId, settled)
    void settled.then(() => {
      if (saveQueue.get(attemptId) === settled) saveQueue.delete(attemptId)
    })
    return tail
  }

  async function runGrade(attemptId: string, task: 1 | 2): Promise<GradeResult> {
    const attempt = await attempts.get(attemptId)
    if (!attempt || attempt.section !== 'writing' || attempt.session.status !== 'submitted') {
      return { ok: false, error: 'not-submitted' }
    }
    const essay = attempt.session.responses[String(task)] ?? ''
    const wordCount = countEssayWords(essay)
    if (wordCount < MIN_WORDS_TO_GRADE) return { ok: false, error: 'too-short' }
    const key = await deps.keys.get()
    if (key === null) return { ok: false, error: 'no-key' }

    let test: Awaited<ReturnType<typeof content.getTest>>
    try {
      test = await content.getTest(attempt.testId)
    } catch {
      // never pass on the raw error, it can contain a file path
      return { ok: false, error: 'not-submitted' }
    }
    const writingTask = test.writing?.tasks.find((t) => t.number === task)
    if (!writingTask) return { ok: false, error: 'not-submitted' }

    const promptText = writingTask.prompt
      .map((block) => (block.type === 'image' ? '' : block.text))
      .filter((text) => text !== '')
      .join('\n\n')
    const imageBlock = writingTask.prompt.find((block) => block.type === 'image')
    let image: { mimeType: string; data: string } | null = null
    if (imageBlock && imageBlock.type === 'image') {
      const path = content.resolveAsset(attempt.testId, imageBlock.src)
      const mimeType = MIME[extname(imageBlock.src).toLowerCase()]
      if (path && mimeType) {
        try {
          image = { mimeType, data: (await readFile(path)).toString('base64') }
        } catch {
          // grade without the picture rather than fail (and never show the path)
        }
      }
    }

    try {
      const model = await chosenModel(key)
      const grade = await gradeEssay(
        deps.http,
        key,
        model,
        { task: writingTask, promptText, image, essay, wordCount, kind: test.kind },
        options
      )
      // the student may have changed the attempt while we waited, so load it again
      await saveGrade(attemptId, task, grade)
      return { ok: true, grade }
    } catch (err) {
      if (err instanceof GeminiFailure) return { ok: false, error: err.code }
      // no cause on purpose: an unexpected error could carry the key
      // eslint-disable-next-line preserve-caught-error
      throw new Error('Grading failed')
    }
  }

  function grade(attemptId: string, task: 1 | 2): Promise<GradeResult> {
    const id = `${attemptId}:${task}`
    const existing = running.get(id)
    if (existing) return existing
    const started = runGrade(attemptId, task).finally(() => running.delete(id))
    running.set(id, started)
    return started
  }

  const handlers = {
    [CH.contentList]: async () => content.listInstalled(),
    [CH.contentGetTest]: async (id) => content.getTest(idSchema.parse(id)),
    [CH.contentCheckUpdates]: async () => {
      const manifest = await fetchManifest(await manifestUrl(), deps.fetch)
      return diffManifest(manifest, await content.listInstalled())
    },
    [CH.contentInstall]: async (ids) => {
      const wanted = [...new Set(idListSchema.parse(ids))]
      const url = await manifestUrl()
      const manifest = await fetchManifest(url, deps.fetch)
      const entries = manifest.tests.filter((entry) => wanted.includes(entry.id))
      const report = await installEntries(url, entries, content, deps.fetch, deps.sendProgress)
      for (const id of wanted) {
        if (!entries.some((entry) => entry.id === id)) {
          report.failed.push({ id, error: 'Not found in content source' })
        }
      }
      return report
    },
    [CH.contentImportFolder]: async () => {
      const folder = await deps.pickFolder()
      return folder === null ? null : content.importFolder(folder)
    },
    [CH.attemptsList]: async () => attempts.list(),
    [CH.attemptsGet]: async (id) => attempts.get(attemptIdSchema.parse(id)),
    [CH.attemptsSave]: async (attempt) => attempts.save(attemptSchema.parse(attempt)),
    [CH.attemptsRemove]: async (id) => attempts.remove(attemptIdSchema.parse(id)),
    [CH.attemptsInProgress]: async () => attempts.inProgress(),
    [CH.attemptsInProgressFor]: async (id) => attempts.inProgressFor(idSchema.parse(id)),
    [CH.settingsGet]: async () => settings.get(),
    [CH.settingsSet]: async (patch) => {
      const parsed = settingsPatchSchema.parse(patch)
      const was = (await settings.get()).checkAppUpdates
      const next = await settings.set(parsed)
      if (next.checkAppUpdates && !was) deps.recheckUpdates()
      return next
    },
    [CH.geminiStatus]: async () => {
      const hasKey = await deps.keys.has()
      const model = (await settings.get()).geminiModel
      return { hasKey, model }
    },
    [CH.geminiSetKey]: async (raw) => {
      const key = apiKeySchema.parse(raw)
      let names: string[]
      try {
        names = await listModels(deps.http, key, options)
      } catch (err) {
        if (err instanceof GeminiFailure) return { ok: false, error: err.code }
        return { ok: false, error: 'offline' }
      }
      try {
        await deps.keys.set(key)
      } catch {
        return { ok: false, error: 'storage' }
      }
      if ((await settings.get()).geminiModel === '') {
        const picked = pickModel(usable(names))
        if (picked !== null) await settings.set({ geminiModel: picked })
      }
      return { ok: true }
    },
    [CH.geminiRemoveKey]: async () => deps.keys.remove(),
    [CH.geminiModels]: async () => {
      const key = await deps.keys.get()
      if (key === null) return []
      try {
        return usable(await listModels(deps.http, key, options))
      } catch {
        return []
      }
    },
    [CH.geminiGrade]: async (attemptId, task) =>
      grade(attemptIdSchema.parse(attemptId), taskSchema.parse(task)),
    [CH.appVersion]: async () => deps.appVersion(),
    [CH.appLatestRelease]: async () =>
      (await settings.get()).checkAppUpdates ? deps.latestRelease() : null,
    [CH.appOpenExternal]: async (url) => deps.openExternal(externalUrlSchema.parse(url))
  }
  return handlers
}

export function registerIpc(handlers: Handlers): void {
  for (const [channel, handler] of Object.entries(handlers)) {
    ipcMain.handle(channel, (_event, ...args) => handler(...args))
  }
}
