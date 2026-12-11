import type { ManifestEntry, Test } from './content/schema'
import type { InstalledTest } from './content/installed'
import type { Attempt, AttemptSummary } from './attempts'
import type { Settings } from './settings'

export type InstallReport = {
  installed: string[]
  failed: { id: string; error: string }[]
}

export type UpdateItem = {
  entry: ManifestEntry
  status: 'new' | 'update' | 'installed'
}

export type InstallProgress = { id: string; done: number; total: number }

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
  app: { version(): Promise<string>; openExternal(url: string): Promise<void> }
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
  appVersion: 'app:version',
  appOpenExternal: 'app:open-external'
} as const
