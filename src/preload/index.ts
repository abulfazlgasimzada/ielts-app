import { contextBridge, ipcRenderer } from 'electron'
import { CH, type IeltsApi, type InstallProgress } from '../shared/ipc'

const invoke =
  (channel: string) =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (...args: unknown[]): Promise<any> =>
    ipcRenderer.invoke(channel, ...args)

const api: IeltsApi = {
  content: {
    listInstalled: invoke(CH.contentList),
    getTest: invoke(CH.contentGetTest),
    checkUpdates: invoke(CH.contentCheckUpdates),
    install: invoke(CH.contentInstall),
    importFolder: invoke(CH.contentImportFolder),
    onProgress(cb) {
      const listener = (_event: unknown, progress: InstallProgress): void => cb(progress)
      ipcRenderer.on(CH.contentProgress, listener)
      return () => {
        ipcRenderer.removeListener(CH.contentProgress, listener)
      }
    }
  },
  attempts: {
    list: invoke(CH.attemptsList),
    get: invoke(CH.attemptsGet),
    save: invoke(CH.attemptsSave),
    remove: invoke(CH.attemptsRemove),
    inProgress: invoke(CH.attemptsInProgress),
    inProgressFor: invoke(CH.attemptsInProgressFor)
  },
  settings: {
    get: invoke(CH.settingsGet),
    set: invoke(CH.settingsSet)
  },
  gemini: {
    status: invoke(CH.geminiStatus),
    setKey: invoke(CH.geminiSetKey),
    removeKey: invoke(CH.geminiRemoveKey),
    models: invoke(CH.geminiModels),
    grade: invoke(CH.geminiGrade)
  },
  app: {
    platform: process.platform,
    version: invoke(CH.appVersion),
    openExternal: invoke(CH.appOpenExternal),
    latestRelease: invoke(CH.appLatestRelease),
    onUpdateAvailable(cb) {
      const listener = (_event: unknown, release: { version: string; url: string }): void =>
        cb(release)
      ipcRenderer.on(CH.appUpdateAvailable, listener)
      return () => {
        ipcRenderer.removeListener(CH.appUpdateAvailable, listener)
      }
    },
    onNavigate(cb) {
      const listener = (_event: unknown, path: string): void => cb(path)
      ipcRenderer.on(CH.appNavigate, listener)
      return () => {
        ipcRenderer.removeListener(CH.appNavigate, listener)
      }
    }
  }
}

contextBridge.exposeInMainWorld('ielts', api)
