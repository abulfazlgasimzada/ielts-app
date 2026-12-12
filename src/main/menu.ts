import type { MenuItemConstructorOptions } from 'electron'

type Options = { appName: string; isDev: boolean; onSettings: () => void }

// Windows and Linux get no menu bar at all (null). macOS needs one: the Edit roles are what make
// Cmd+C/V/X/Z/A work in text fields.
export function buildMenuTemplate(
  platform: NodeJS.Platform,
  { appName, isDev, onSettings }: Options
): MenuItemConstructorOptions[] | null {
  if (platform !== 'darwin') return null

  const view: MenuItemConstructorOptions[] = isDev
    ? [{ label: 'View', submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }] }]
    : []

  return [
    {
      label: appName,
      submenu: [
        { role: 'about', label: `About ${appName}` },
        { type: 'separator' },
        { label: 'Settings…', accelerator: 'Cmd+,', click: onSettings },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    ...view,
    { label: 'Window', role: 'windowMenu' }
  ]
}
