import { app } from 'electron'
import { join } from 'node:path'

export function getDataDir(): string {
  return process.env.IELTS_DATA_DIR ?? app.getPath('userData')
}

export const contentDir = (): string => join(getDataDir(), 'content')
export const attemptsDir = (): string => join(getDataDir(), 'attempts')
export const settingsFile = (): string => join(getDataDir(), 'settings.json')
export const geminiKeyFile = (): string => join(getDataDir(), 'gemini-key.bin')
