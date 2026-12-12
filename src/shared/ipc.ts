import type { ManifestEntry, Test } from './content/schema'
import type { InstalledTest } from './content/installed'
import type { Attempt, AttemptSummary } from './attempts'
import type { Settings } from './settings'
import type { GeminiError } from './gemini'
import type { WritingGrade } from './writing'

export type InstallReport = {
  installed: string[]
  failed: { id: string; error: string }[]
}

export type UpdateItem = {
  entry: ManifestEntry
  status: 'new' | 'update' | 'installed'
}

export type InstallProgress = { id: string; done: number; total: number }

export type { GeminiError }

export interface IeltsApi {
  content: {
    listInstalled(): Promise<InstalledTest[]>
    getTest(id: string): Promise<Test>
    checkUpdates(): Promise<UpdateItem[]>
    install(ids: string[]): Promise<InstallReport>
    importFolder(): Promise<InstallReport | null>
    onProgress(cb: (p: InstallProgress) => void): () => void
  }
  attempts: {
    list(): Promise<AttemptSummary[]>
    get(id: string): Promise<Attempt | null>
    save(attempt: Attempt): Promise<void>
    remove(id: string): Promise<void>
    inProgress(): Promise<Attempt | null>
    inProgressFor(testId: string): Promise<Attempt | null>
  }
  settings: {
    get(): Promise<Settings>
    set(patch: Partial<Settings>): Promise<Settings>
  }
  gemini: {
    status(): Promise<{ hasKey: boolean; model: string }>
    setKey(key: string): Promise<{ ok: true } | { ok: false; error: GeminiError | 'storage' }>
    removeKey(): Promise<void>
    models(): Promise<string[]>
    grade(
      attemptId: string,
      task: 1 | 2
    ): Promise<
      | { ok: true; grade: WritingGrade }
      | { ok: false; error: GeminiError | 'no-key' | 'too-short' | 'not-submitted' }
    >
  }
  app: {
    /** process.platform of the main process, read once at load. */
    platform: string
    version(): Promise<string>
    openExternal(url: string): Promise<void>
    latestRelease(): Promise<{ version: string; url: string } | null>
    onUpdateAvailable(cb: (release: { version: string; url: string }) => void): () => void
    /** The main process asks the renderer to go to a route, e.g. from the macOS app menu. */
    onNavigate(cb: (path: string) => void): () => void
  }
}

export const CH = {
  contentList: 'content:list',
  contentGetTest: 'content:get-test',
  contentCheckUpdates: 'content:check-updates',
  contentInstall: 'content:install',
  contentImportFolder: 'content:import-folder',
  contentProgress: 'content:progress',
  attemptsList: 'attempts:list',
  attemptsGet: 'attempts:get',
  attemptsSave: 'attempts:save',
  attemptsRemove: 'attempts:remove',
  attemptsInProgress: 'attempts:in-progress',
  attemptsInProgressFor: 'attempts:in-progress-for',
  settingsGet: 'settings:get',
  settingsSet: 'settings:set',
  geminiStatus: 'gemini:status',
  geminiSetKey: 'gemini:set-key',
  geminiRemoveKey: 'gemini:remove-key',
  geminiModels: 'gemini:models',
  geminiGrade: 'gemini:grade',
  appVersion: 'app:version',
  appOpenExternal: 'app:open-external',
  appLatestRelease: 'app:latest-release',
  appUpdateAvailable: 'app:update-available',
  appNavigate: 'app:navigate'
} as const
