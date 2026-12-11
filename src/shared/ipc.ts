import type { ManifestEntry } from './content/schema'

export type InstallReport = {
  installed: string[]
  failed: { id: string; error: string }[]
}

export type UpdateItem = {
  entry: ManifestEntry
  status: 'new' | 'update' | 'installed'
}
