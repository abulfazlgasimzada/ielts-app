import { describe, expect, it, vi } from 'vitest'
import type { MenuItemConstructorOptions } from 'electron'
import { buildMenuTemplate } from '../../src/main/menu'

const options = { appName: 'Bandwise', isDev: false, onSettings: vi.fn() }

function submenu(
  template: MenuItemConstructorOptions[],
  label: string
): MenuItemConstructorOptions[] {
  const item = template.find((entry) => entry.label === label)
  return (item?.submenu ?? []) as MenuItemConstructorOptions[]
}

describe('buildMenuTemplate', () => {
  it('gives Windows and Linux no menu', () => {
    expect(buildMenuTemplate('win32', options)).toBeNull()
    expect(buildMenuTemplate('linux', options)).toBeNull()
  })

  it('gives macOS an app menu and an Edit menu with the clipboard roles', () => {
    const template = buildMenuTemplate('darwin', options)!
    const edit = submenu(template, 'Edit').map((item) => item.role)
    expect(edit).toEqual(
      expect.arrayContaining(['undo', 'redo', 'cut', 'copy', 'paste', 'selectAll'])
    )
    const app = submenu(template, 'Bandwise')
    expect(app.map((item) => item.role)).toEqual(expect.arrayContaining(['about', 'hide', 'quit']))
  })

  it('opens Settings with Cmd+,', () => {
    const onSettings = vi.fn()
    const template = buildMenuTemplate('darwin', { ...options, onSettings })!
    const settings = submenu(template, 'Bandwise').find((item) => item.accelerator === 'Cmd+,')
    settings?.click?.({} as never, undefined, {} as never)
    expect(onSettings).toHaveBeenCalled()
  })

  it('only has a View menu in development', () => {
    expect(submenu(buildMenuTemplate('darwin', options)!, 'View')).toEqual([])
    const dev = buildMenuTemplate('darwin', { ...options, isDev: true })!
    expect(submenu(dev, 'View').map((item) => item.role)).toContain('reload')
  })
})
