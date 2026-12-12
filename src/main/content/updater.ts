import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { Manifest, ManifestEntry } from '../../shared/content/schema'
import { isSafeRelativePath, validateManifest } from '../../shared/content/validate'
import type { InstallReport, UpdateItem } from '../../shared/ipc'
import { safeJoin } from '../fs/safePath'
import type { InstalledTest } from '../../shared/content/installed'
import type { ContentStore } from './store'

export type FetchLike = (url: string) => Promise<{
  ok: boolean
  status: number
  headers?: { get(name: string): string | null }
  body: ReadableStream<Uint8Array> | null
  text(): Promise<string>
}>

const unreachable = 'Could not reach content source'

export async function fetchManifest(url: string, fetchImpl: FetchLike): Promise<Manifest> {
  const response = await fetchImpl(url).catch(() => {
    throw new Error(unreachable)
  })
  if (!response.ok) throw new Error(`Content source returned ${response.status}`)
  let json: unknown
  try {
    json = JSON.parse(await response.text())
  } catch {
    throw new Error('Content manifest is invalid: not valid JSON')
  }
  const checked = validateManifest(json)
  if (!checked.ok) throw new Error(`Content manifest is invalid: ${checked.errors.join('; ')}`)
  return checked.manifest
}

export function diffManifest(manifest: Manifest, installed: InstalledTest[]): UpdateItem[] {
  const versions = new Map(installed.map((t) => [t.id, t.version]))
  return manifest.tests.map((entry) => {
    const have = versions.get(entry.id)
    if (have === undefined) return { entry, status: 'new' }
    return { entry, status: have < entry.version ? 'update' : 'installed' }
  })
}

function fileUrl(manifestUrl: string, path: string): string {
  const base = new URL('.', manifestUrl)
  return new URL(path.split('/').map(encodeURIComponent).join('/'), base).href
}

// Writes the body to disk chunk by chunk and checks the size and hash on the way.
async function saveBody(
  body: ReadableStream<Uint8Array> | null,
  target: string,
  file: ManifestEntry['files'][number]
): Promise<void> {
  if (!body) throw new Error(unreachable)
  const hash = createHash('sha256')
  const reader = body.getReader()
  let received = 0
  async function* chunks(): AsyncGenerator<Uint8Array> {
    try {
      for (;;) {
        const chunk = await reader.read().catch(() => {
          throw new Error(unreachable)
        })
        if (chunk.done) return
        yield chunk.value
      }
    } finally {
      await reader.cancel().catch(() => {})
    }
  }
  const check = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      received += chunk.length
      if (received > file.size) return done(new Error(`Download too large: ${file.path}`))
      hash.update(chunk)
      done(null, chunk)
    }
  })
  // pipeline closes the file again on any failure
  await pipeline(Readable.from(chunks()), check, createWriteStream(target))
  if (hash.digest('hex') !== file.sha256) throw new Error(`hash mismatch: ${file.path}`)
}

async function downloadEntry(
  manifestUrl: string,
  entry: ManifestEntry,
  tempDir: string,
  fetchImpl: FetchLike,
  onProgress: (done: number) => void
): Promise<void> {
  onProgress(0)
  let done = 0
  for (const file of entry.files) {
    const response = await fetchImpl(fileUrl(manifestUrl, file.path)).catch(() => {
      throw new Error(unreachable)
    })
    if (!response.ok) throw new Error(`Download failed (${response.status}): ${file.path}`)
    const announced = Number(response.headers?.get('content-length'))
    if (announced > file.size) throw new Error(`Download too large: ${file.path}`)
    const target = safeJoin(tempDir, file.path)
    if (target === null) throw new Error(`unsafe path: ${file.path}`)
    await mkdir(dirname(target), { recursive: true })
    await saveBody(response.body, target, file)
    onProgress(++done)
  }
}

export async function installEntries(
  manifestUrl: string,
  entries: ManifestEntry[],
  store: ContentStore,
  fetchImpl: FetchLike,
  onProgress: (p: { id: string; done: number; total: number }) => void
): Promise<InstallReport> {
  const report: InstallReport = { installed: [], failed: [] }
  for (const entry of entries) {
    const unsafe = entry.files.find((file) => !isSafeRelativePath(file.path))
    if (unsafe) {
      report.failed.push({ id: entry.id, error: `unsafe path: ${unsafe.path}` })
      continue
    }
    let tempDir: string | null = null
    try {
      tempDir = await mkdtemp(join(tmpdir(), 'ielts-dl-'))
      await downloadEntry(manifestUrl, entry, tempDir, fetchImpl, (done) =>
        onProgress({ id: entry.id, done, total: entry.files.length })
      )
      await store.installFromDirectory(tempDir, entry)
      report.installed.push(entry.id)
    } catch (err) {
      report.failed.push({ id: entry.id, error: (err as Error).message })
    } finally {
      if (tempDir) await rm(tempDir, { recursive: true, force: true }).catch(() => {})
    }
  }
  return report
}
