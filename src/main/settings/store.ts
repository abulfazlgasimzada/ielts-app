import { MODEL_NAME_PATTERN } from '../../shared/gemini'
import { DEFAULT_SETTINGS } from '../../shared/settings'
import type { Settings } from '../../shared/settings'
import { readJsonSafe, writeJsonAtomic } from '../fs/atomic'

const fontScales: Settings['examFontScale'][] = ['standard', 'large', 'extra-large']
const contrasts: Settings['examContrast'][] = [
  'match-app',
  'black-on-white',
  'white-on-black',
  'yellow-on-black'
]

function parseSettings(raw: unknown): Settings {
  const input = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const {
    contentManifestUrl,
    examFontScale,
    examContrast,
    candidateName,
    audioVolume,
    geminiModel,
    checkAppUpdates
  } = input
  return {
    contentManifestUrl:
      typeof contentManifestUrl === 'string'
        ? contentManifestUrl
        : DEFAULT_SETTINGS.contentManifestUrl,
    examFontScale: fontScales.includes(examFontScale as Settings['examFontScale'])
      ? (examFontScale as Settings['examFontScale'])
      : DEFAULT_SETTINGS.examFontScale,
    examContrast: contrasts.includes(examContrast as Settings['examContrast'])
      ? (examContrast as Settings['examContrast'])
      : DEFAULT_SETTINGS.examContrast,
    candidateName:
      typeof candidateName === 'string' ? candidateName : DEFAULT_SETTINGS.candidateName,
    audioVolume:
      typeof audioVolume === 'number' && audioVolume >= 0 && audioVolume <= 1
        ? audioVolume
        : DEFAULT_SETTINGS.audioVolume,
    geminiModel:
      typeof geminiModel === 'string' && MODEL_NAME_PATTERN.test(geminiModel)
        ? geminiModel
        : DEFAULT_SETTINGS.geminiModel,
    checkAppUpdates:
      typeof checkAppUpdates === 'boolean' ? checkAppUpdates : DEFAULT_SETTINGS.checkAppUpdates
  }
}

export type SettingsStore = {
  get(): Promise<Settings>
  set(patch: Partial<Settings>): Promise<Settings>
}

export function createSettingsStore(file: string): SettingsStore {
  async function get(): Promise<Settings> {
    return (await readJsonSafe(file, parseSettings)) ?? { ...DEFAULT_SETTINGS }
  }

  async function set(patch: Partial<Settings>): Promise<Settings> {
    const next = parseSettings({ ...(await get()), ...patch })
    await writeJsonAtomic(file, next)
    return next
  }

  return { get, set }
}
