import { app, BrowserWindow, dialog, Menu, safeStorage, shell } from 'electron'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { CH } from '../shared/ipc'
import { createUpdateChecker } from './appUpdate'
import { createAttemptStore } from './attempts/store'
import { createContentStore } from './content/store'
import { createKeyStore } from './gemini/keyStore'
import { plainBox } from './gemini/plainBox'
import type { HttpLike } from './http'
import { createHandlers, registerIpc } from './ipc'
import { attemptsDir, contentDir, geminiKeyFile, settingsFile } from './paths'
import { registerContentProtocol, registerContentScheme } from './protocol'
import { createSettingsStore } from './settings/store'
import { buildMenuTemplate } from './menu'
import { createMainWindow } from './window'

registerContentScheme()

app.whenReady().then(() => {
  electronApp.setAppUserModelId('me.desttex.bandwise')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  const content = createContentStore(contentDir())
  registerContentProtocol(content)

  const settings = createSettingsStore(settingsFile())
  const http = (url: string, init: Parameters<HttpLike>[1]): ReturnType<HttpLike> =>
    fetch(url, init)
  const updates = createUpdateChecker({
    http,
    current: app.getVersion(),
    enabled: async () => (await settings.get()).checkAppUpdates,
    // Test hook, like IELTS_GEMINI_URL: e2e tests and the screenshot script point the release
    // check at a small local server. A packaged app always asks GitHub.
    url: app.isPackaged ? undefined : process.env.IELTS_RELEASES_URL,
    onFound: (release) => {
      for (const win of BrowserWindow.getAllWindows()) {
        if (!win.isDestroyed()) win.webContents.send(CH.appUpdateAvailable, release)
      }
    }
  })
  updates.start()
  app.on('will-quit', () => updates.stop())

  let mainWindow: BrowserWindow | null = null
  registerIpc(
    createHandlers({
      settings,
      attempts: createAttemptStore(attemptsDir()),
      content,
      fetch: (url) => fetch(url),
      http,
      latestRelease: () => updates.latest(),
      recheckUpdates: () => void updates.run(),
      keys: createKeyStore(
        geminiKeyFile(),
        !app.isPackaged && process.env.IELTS_E2E_PLAIN_KEYS ? plainBox : safeStorage
      ),
      geminiBaseUrl: app.isPackaged ? undefined : process.env.IELTS_GEMINI_URL,
      pickFolder: async () => {
        const options = { properties: ['openDirectory' as const] }
        const picked = mainWindow
          ? await dialog.showOpenDialog(mainWindow, options)
          : await dialog.showOpenDialog(options)
        return picked.canceled ? null : picked.filePaths[0]
      },
      sendProgress: (progress) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send(CH.contentProgress, progress)
        }
      },
      appVersion: () => app.getVersion(),
      openExternal: (url) => shell.openExternal(url)
    })
  )

  function openWindow(): void {
    const window = createMainWindow()
    window.on('closed', () => {
      if (mainWindow === window) mainWindow = null
    })
    mainWindow = window
  }

  const template = buildMenuTemplate(process.platform, {
    appName: app.getName(),
    isDev: !app.isPackaged,
    onSettings: () => {
      const target = mainWindow ?? BrowserWindow.getAllWindows()[0]
      if (target && !target.isDestroyed()) target.webContents.send(CH.appNavigate, '/settings')
    }
  })
  Menu.setApplicationMenu(template ? Menu.buildFromTemplate(template) : null)

  openWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) openWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
