import { BrowserWindow, nativeTheme } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'

import { chromeColors, TITLE_BAR_HEIGHT } from './theme'

export function createMainWindow(): BrowserWindow {
  // Same colours as --bg in tokens.css, so the window does not flash white while loading.
  const colors = chromeColors(nativeTheme.shouldUseDarkColors)
  const windows = process.platform === 'win32'
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    title: 'Bandwise',
    icon,
    backgroundColor: colors.background,
    ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset' as const } : {}),
    ...(windows
      ? {
          titleBarStyle: 'hidden' as const,
          titleBarOverlay: {
            color: colors.background,
            symbolColor: colors.symbol,
            height: TITLE_BAR_HEIGHT
          }
        }
      : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false
    }
  })

  window.once('ready-to-show', () => window.show())

  // Keep the window background and the Windows caption buttons in step with light/dark mode.
  const applyTheme = (): void => {
    if (window.isDestroyed()) return
    const next = chromeColors(nativeTheme.shouldUseDarkColors)
    window.setBackgroundColor(next.background)
    if (windows) {
      window.setTitleBarOverlay({
        color: next.background,
        symbolColor: next.symbol,
        height: TITLE_BAR_HEIGHT
      })
    }
  }
  nativeTheme.on('updated', applyTheme)
  window.once('closed', () => nativeTheme.removeListener('updated', applyTheme))
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    window.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    window.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return window
}
