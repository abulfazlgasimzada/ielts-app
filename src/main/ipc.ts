import { ipcMain } from 'electron'
import { z } from 'zod'
import { attemptSchema } from '../shared/attempts'
import { CH, type InstallProgress } from '../shared/ipc'
import type { AttemptStore } from './attempts/store'
import type { ContentStore } from './content/store'
import { diffManifest, fetchManifest, installEntries, type FetchLike } from './content/updater'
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
}

export type Handlers = Record<string, (...args: unknown[]) => Promise<unknown>>

const idSchema = z.string().regex(/^[a-z0-9-]+$/)
const attemptIdSchema = z.string().regex(/^[A-Za-z0-9-]{1,64}$/)
const externalUrlSchema = z.string().startsWith('https://github.com/wdest/')
const idListSchema = z.array(idSchema).nonempty().max(200)

const settingsPatchSchema = z
  .object({
    contentManifestUrl: z
      .string()
      .url()
      .refine((url) => new URL(url).protocol === 'https:', 'must be an https URL'),
    examFontScale: z.enum(['standard', 'large', 'extra-large']),
    examContrast: z.enum(['black-on-white', 'white-on-black', 'yellow-on-black']),
    candidateName: z.string(),
    audioVolume: z.number().min(0).max(1)
  })
  .partial()
  .strict()

export function createHandlers(deps: HandlerDeps): Handlers {
  const { settings, attempts, content } = deps

  async function manifestUrl(): Promise<string> {
    return (await settings.get()).contentManifestUrl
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
    [CH.settingsSet]: async (patch) => settings.set(settingsPatchSchema.parse(patch)),
    [CH.appVersion]: async () => deps.appVersion(),
    [CH.appOpenExternal]: async (url) => deps.openExternal(externalUrlSchema.parse(url))
  }
  return handlers
}

export function registerIpc(handlers: Handlers): void {
  for (const [channel, handler] of Object.entries(handlers)) {
    ipcMain.handle(channel, (_event, ...args) => handler(...args))
  }
}
