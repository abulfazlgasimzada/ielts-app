import { DEFAULT_CONTENT_MANIFEST_URL } from './config'

export type Settings = {
  contentManifestUrl: string
  examFontScale: 'standard' | 'large' | 'extra-large'
  examContrast: 'match-app' | 'black-on-white' | 'white-on-black' | 'yellow-on-black'
  candidateName: string
  audioVolume: number
  geminiModel: string
  checkAppUpdates: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  contentManifestUrl: DEFAULT_CONTENT_MANIFEST_URL,
  examFontScale: 'standard',
  examContrast: 'match-app',
  candidateName: 'Candidate',
  audioVolume: 0.8,
  geminiModel: '',
  checkAppUpdates: true
}
