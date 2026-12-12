import { randomBytes } from 'node:crypto'
import {
  copyFile,
  lstat,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  stat
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import type { ManifestEntry, Test } from '../../shared/content/schema'
import {
  isReadingExamEligible,
  isSafeRelativePath,
  validateManifest,
  validateTest
} from '../../shared/content/validate'
import type { InstalledTest } from '../../shared/content/installed'
import type { InstallReport } from '../../shared/ipc'
import { readJsonSafe, stripBom, writeJsonAtomic } from '../fs/atomic'
import { safeJoin } from '../fs/safePath'
import { sha256File } from './hash'

const sectionNames = ['reading', 'listening', 'writing']

const asRecord = (x: unknown): Record<string, unknown> =>
  typeof x === 'object' && x !== null ? (x as Record<string, unknown>) : {}

async function exists(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    () => false
  )
}

export type ContentStore = {
  listInstalled(): Promise<InstalledTest[]>
  getTest(id: string): Promise<Test>
  resolveAsset(id: string, rel: string): string | null
  installFromDirectory(srcRoot: string, entry: ManifestEntry): Promise<void>
  importFolder(folder: string): Promise<InstallReport>
}

export function createContentStore(dir: string): ContentStore {
  async function readRawTest(id: string): Promise<unknown> {
    const file = join(dir, id, 'test.json')
    if (!(await exists(file))) return undefined
    try {
      return JSON.parse(stripBom(await readFile(file, 'utf8')))
    } catch {
      console.warn(`skipping unreadable file ${file}`)
      return null
    }
  }

  async function describeInstalled(id: string): Promise<InstalledTest | null> {
    const raw = await readRawTest(id)
    if (raw === undefined) return null
    const fields = asRecord(raw)
    const meta = await readJsonSafe(join(dir, id, '.meta.json'), asRecord)
    const checked = validateTest(raw)
    const idError =
      checked.ok && checked.test.id !== id
        ? `Test id "${checked.test.id}" does not match its folder "${id}"`
        : null
    const errors = checked.ok ? (idError ? [idError] : []) : checked.errors
    return {
      id,
      title: typeof fields.title === 'string' ? fields.title : id,
      kind: fields.kind === 'general' ? 'general' : 'academic',
      version: typeof meta?.version === 'number' ? meta.version : 0,
      sections: sectionNames.filter((name) => name in fields),
      valid: errors.length === 0,
      errors,
      examEligible: checked.ok && idError === null && isReadingExamEligible(checked.test)
    }
  }

  // Leftovers from an install that was interrupted by a crash.
  const cleanedUp = readdir(dir).then(
    (names) =>
      Promise.all(
        names
          .filter((name) => name.startsWith('.staging-') || name.startsWith('.old-'))
          .map((name) =>
            rm(join(dir, name), { recursive: true, force: true }).catch(() =>
              console.warn(`could not remove leftover ${name}`)
            )
          )
      ),
    () => []
  )

  async function listInstalled(): Promise<InstalledTest[]> {
    await cleanedUp
    await mkdir(dir, { recursive: true })
    const entries = await readdir(dir, { withFileTypes: true })
    const ids = entries.filter((e) => e.isDirectory() && !e.name.startsWith('.')).map((e) => e.name)
    const installed = await Promise.all(ids.map(describeInstalled))
    return installed.filter((t): t is InstalledTest => t !== null)
  }

  async function getTest(id: string): Promise<Test> {
    const raw = await readRawTest(id)
    if (raw === undefined) throw new Error(`Test not found: ${id}`)
    const checked = validateTest(raw)
    if (!checked.ok || checked.test.id !== id) throw new Error(`Test is invalid: ${id}`)
    return checked.test
  }

  function resolveAsset(id: string, rel: string): string | null {
    if (!/^[a-z0-9-]+$/.test(id)) return null
    return safeJoin(join(dir, id), rel)
  }

  async function assertNoSymlinks(srcRoot: string, path: string): Promise<void> {
    let current = srcRoot
    for (const part of path.split('/')) {
      current = join(current, part)
      const info = await lstat(current).catch(() => null)
      if (info === null) throw new Error(`missing file: ${path}`)
      if (info.isSymbolicLink()) throw new Error(`unsafe path: ${path}`)
    }
  }

  async function copyVerified(
    srcRoot: string,
    entry: ManifestEntry,
    staging: string
  ): Promise<void> {
    const prefix = `tests/${entry.id}/`
    if (!entry.files.some((file) => file.path === `${prefix}test.json`)) {
      throw new Error(`missing file: ${prefix}test.json`)
    }
    for (const file of entry.files) {
      if (!isSafeRelativePath(file.path) || !file.path.startsWith(prefix)) {
        throw new Error(`unsafe path: ${file.path}`)
      }
      const source = safeJoin(srcRoot, file.path)
      if (source === null) throw new Error(`unsafe path: ${file.path}`)
      await assertNoSymlinks(srcRoot, file.path)
      const target = safeJoin(staging, file.path.slice(prefix.length))
      if (target === null) throw new Error(`unsafe path: ${file.path}`)
      await mkdir(dirname(target), { recursive: true })
      await copyFile(source, target)
      const sizeOk = (await stat(target)).size === file.size
      if (!sizeOk || (await sha256File(target)) !== file.sha256) {
        throw new Error(`hash mismatch: ${file.path}`)
      }
    }
  }

  // Two installs of one test at once (Download all plus a single Download) would race on the
  // final rename, so installs of the same id wait for each other.
  const installing = new Map<string, Promise<void>>()

  function installFromDirectory(srcRoot: string, entry: ManifestEntry): Promise<void> {
    const previous = installing.get(entry.id) ?? Promise.resolve()
    const next = previous.catch(() => {}).then(() => installOnce(srcRoot, entry))
    installing.set(entry.id, next)
    void next
      .finally(() => {
        if (installing.get(entry.id) === next) installing.delete(entry.id)
      })
      .catch(() => {})
    return next
  }

  async function installOnce(srcRoot: string, entry: ManifestEntry): Promise<void> {
    await cleanedUp
    const suffix = randomBytes(4).toString('hex')
    const staging = join(dir, `.staging-${entry.id}-${suffix}`)
    const old = join(dir, `.old-${entry.id}-${suffix}`)
    const target = join(dir, entry.id)
    try {
      await mkdir(staging, { recursive: true })
      await copyVerified(srcRoot, entry, staging)
      const staged = JSON.parse(stripBom(await readFile(join(staging, 'test.json'), 'utf8'))) as {
        id?: unknown
      }
      if (staged.id !== entry.id) throw new Error(`test id does not match manifest: ${entry.id}`)
      await writeJsonAtomic(join(staging, '.meta.json'), { version: entry.version })
    } catch (err) {
      await rm(staging, { recursive: true, force: true })
      throw err
    }
    const hadPrevious = await exists(target)
    if (hadPrevious) await rename(target, old)
    try {
      await rename(staging, target)
    } catch (err) {
      if (hadPrevious) await rename(old, target)
      await rm(staging, { recursive: true, force: true })
      throw err
    }
    if (hadPrevious) await rm(old, { recursive: true, force: true })
  }

  // Every string stored under a "src" key is a file the test needs (images, audio).
  function referencedFiles(node: unknown, found = new Set<string>()): Set<string> {
    if (Array.isArray(node)) node.forEach((item) => referencedFiles(item, found))
    else if (typeof node === 'object' && node !== null) {
      for (const [key, value] of Object.entries(node)) {
        if (key === 'src' && typeof value === 'string') found.add(value)
        else referencedFiles(value, found)
      }
    }
    return found
  }

  async function buildEntry(testDir: string): Promise<ManifestEntry> {
    let raw: unknown
    try {
      raw = JSON.parse(stripBom(await readFile(join(testDir, 'test.json'), 'utf8')))
    } catch (err) {
      throw new Error(`test.json: not valid JSON (${(err as Error).message})`, { cause: err })
    }
    const checked = validateTest(raw)
    if (!checked.ok) throw new Error(checked.errors.map((e) => `test.json: ${e}`).join('\n'))
    const test = checked.test
    const paths = ['test.json', ...referencedFiles(raw)]
    const files: ManifestEntry['files'] = []
    for (const rel of paths) {
      if (safeJoin(testDir, rel) === null) throw new Error(`Unsafe file path: ${rel}`)
      try {
        await assertNoSymlinks(testDir, rel)
      } catch (err) {
        const message = (err as Error).message
        throw new Error(message.startsWith('missing') ? `Missing file: ${rel}` : message, {
          cause: err
        })
      }
      const file = join(testDir, rel)
      const info = await stat(file)
      if (!info.isFile()) throw new Error(`Missing file: ${rel}`)
      files.push({
        path: `tests/${test.id}/${rel}`,
        size: info.size,
        sha256: await sha256File(file)
      })
    }
    const previous = await readJsonSafe(join(dir, test.id, '.meta.json'), asRecord)
    return {
      id: test.id,
      title: test.title,
      kind: test.kind,
      sections: sectionNames.filter((name) => name in asRecord(raw)) as ManifestEntry['sections'],
      version: typeof previous?.version === 'number' ? previous.version + 1 : 1,
      files
    }
  }

  async function importTestFolders(folder: string): Promise<InstallReport> {
    const report: InstallReport = { installed: [], failed: [] }
    const candidates: string[] = []
    if (await exists(join(folder, 'test.json'))) candidates.push(folder)
    else {
      for (const parent of [folder, join(folder, 'tests')]) {
        const names = await readdir(parent, { withFileTypes: true }).catch(() => [])
        for (const e of names) {
          const sub = join(parent, e.name)
          if (e.isDirectory() && (await exists(join(sub, 'test.json')))) candidates.push(sub)
        }
      }
    }
    if (candidates.length === 0) {
      report.failed.push({ id: basename(folder), error: 'No test.json found in this folder' })
      return report
    }
    for (const testDir of candidates) {
      try {
        const entry = await buildEntry(testDir)
        const prefix = `tests/${entry.id}/`
        // installFromDirectory expects the manifest layout, so map each file back to its real place.
        const staged = await mkdtemp(join(tmpdir(), 'ielts-import-'))
        try {
          for (const f of entry.files) {
            const target = join(staged, f.path)
            await mkdir(dirname(target), { recursive: true })
            await copyFile(join(testDir, f.path.slice(prefix.length)), target)
          }
          await installFromDirectory(staged, entry)
        } finally {
          await rm(staged, { recursive: true, force: true })
        }
        report.installed.push(entry.id)
      } catch (err) {
        report.failed.push({ id: basename(testDir), error: (err as Error).message })
      }
    }
    return report
  }

  async function importFolder(folder: string): Promise<InstallReport> {
    if (!(await exists(join(folder, 'manifest.json')))) return importTestFolders(folder)
    const report: InstallReport = { installed: [], failed: [] }
    const raw = await readJsonSafe(join(folder, 'manifest.json'), (x) => x)
    const manifest = validateManifest(raw)
    if (!manifest.ok) {
      report.failed.push({ id: 'manifest', error: manifest.errors.join('; ') })
      return report
    }
    for (const entry of manifest.manifest.tests) {
      try {
        await installFromDirectory(folder, entry)
        report.installed.push(entry.id)
      } catch (err) {
        report.failed.push({ id: entry.id, error: (err as Error).message })
      }
    }
    return report
  }

  return { listInstalled, getTest, resolveAsset, installFromDirectory, importFolder }
}
