import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readdir, readFile, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Attempt } from '../../src/shared/attempts'
import type { ManifestEntry } from '../../src/shared/content/schema'
import { DEFAULT_SETTINGS } from '../../src/shared/settings'
import { createAttemptStore } from '../../src/main/attempts/store'
import { createContentStore } from '../../src/main/content/store'
import { readJsonSafe, writeJsonAtomic } from '../../src/main/fs/atomic'
import { safeJoin } from '../../src/main/fs/safePath'
import { createSettingsStore } from '../../src/main/settings/store'

let tmp: string

beforeEach(async () => {
  tmp = await mkdtemp(join(tmpdir(), 'ielts-'))
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('atomic json', () => {
  it('round-trips and tolerates broken files', async () => {
    const file = join(tmp, 'a.json')
    await writeJsonAtomic(file, { x: 1 })
    expect(await readJsonSafe(file, (v) => v)).toEqual({ x: 1 })
    await writeFile(file, '{"broken')
    expect(await readJsonSafe(file, (v) => v)).toBeNull()
  })
})

describe('safeJoin', () => {
  it('rejects escapes', () => {
    expect(safeJoin('/a', '../b')).toBeNull()
    expect(safeJoin('/a', '/etc/passwd')).toBeNull()
    expect(safeJoin('/a', 'x/../../b')).toBeNull()
    expect(safeJoin('/a', 'x\\..\\..\\b')).toBeNull()
  })
  it('joins safe paths', () => {
    expect(safeJoin('/a', 'img/p.png')).toBe(join('/a', 'img/p.png'))
  })
})

describe('settings store', () => {
  it('defaults, persists, and survives garbage', async () => {
    const file = join(tmp, 'settings.json')
    const store = createSettingsStore(file)
    expect(await store.get()).toEqual(DEFAULT_SETTINGS)
    await store.set({ examContrast: 'yellow-on-black' })
    expect((await createSettingsStore(file).get()).examContrast).toBe('yellow-on-black')
    await writeFile(file, 'garbage')
    expect(await store.get()).toEqual(DEFAULT_SETTINGS)
  })

  it('keeps a valid audioVolume and resets an invalid one', async () => {
    const store = createSettingsStore(join(tmp, 'volume.json'))
    expect((await store.set({ audioVolume: 0.3 })).audioVolume).toBe(0.3)
    expect((await store.set({ audioVolume: 4 })).audioVolume).toBe(DEFAULT_SETTINGS.audioVolume)
  })
})

function attempt(id: string, updatedAt: string, finished = false): Attempt {
  return {
    id,
    testId: 't1',
    testTitle: 'T',
    section: 'reading',
    mode: 'practice',
    createdAt: updatedAt,
    updatedAt,
    session: {
      section: 'reading',
      mode: 'practice',
      partIds: ['p1'],
      status: 'running',
      timeLimitMs: null,
      remainingMs: null,
      responses: {},
      flagged: [],
      checkedPartIds: [],
      currentPartIndex: 0,
      currentQuestion: 1,
      annotations: [],
      audio: null
    },
    result: finished ? { raw: 1, total: 2, band: null } : null
  }
}

describe('attempt store', () => {
  it('lists newest first, finds in-progress, skips corrupt files', async () => {
    const store = createAttemptStore(tmp)
    await store.save(attempt('a', '2026-01-01'))
    await store.save(attempt('b', '2026-01-02', true))
    await store.save(attempt('c', '2026-01-03'))
    await writeFile(join(tmp, 'bad.json'), '{"nope')
    expect((await store.list()).map((a) => a.id)).toEqual(['c', 'b', 'a'])
    expect((await store.inProgress())?.id).toBe('c')
    await store.remove('c')
    expect((await store.inProgress())?.id).toBe('a')
  })
})

describe('attempt ids', () => {
  it('rejects ids that could leave the directory', async () => {
    const store = createAttemptStore(tmp)
    await expect(store.save(attempt('../x', '2026-01-01'))).rejects.toThrow('invalid attempt id')
    await expect(store.save(attempt('a/b', '2026-01-01'))).rejects.toThrow('invalid attempt id')
    expect(await store.get('../x')).toBeNull()
    await store.remove('a/b')
  })
})

const sha = (text: string): string => createHash('sha256').update(text).digest('hex')

const testJson = JSON.stringify({ formatVersion: 1, id: 't1', title: 'One', kind: 'academic' })

async function makeSource(
  body: string,
  version = 1
): Promise<{ root: string; entry: ManifestEntry }> {
  const root = await mkdtemp(join(tmpdir(), 'ielts-src-'))
  await mkdir(join(root, 'tests/t1'), { recursive: true })
  await writeFile(join(root, 'tests/t1/test.json'), body)
  const entry: ManifestEntry = {
    id: 't1',
    title: 'One',
    kind: 'academic',
    sections: [],
    version,
    files: [{ path: 'tests/t1/test.json', sha256: sha(body), size: Buffer.byteLength(body) }]
  }
  return { root, entry }
}

describe('content store', () => {
  it('installs with matching hashes and writes meta', async () => {
    const store = createContentStore(join(tmp, 'content'))
    const { root, entry } = await makeSource(testJson, 3)
    await store.installFromDirectory(root, entry)
    const meta = JSON.parse(await readFile(join(tmp, 'content/t1/.meta.json'), 'utf8'))
    expect(meta).toEqual({ version: 3 })
    expect((await store.getTest('t1')).title).toBe('One')
    expect((await store.listInstalled()).map((t) => t.id)).toEqual(['t1'])
  })

  it('keeps the previous install on hash mismatch', async () => {
    const store = createContentStore(join(tmp, 'content'))
    const first = await makeSource(testJson, 1)
    await store.installFromDirectory(first.root, first.entry)
    const second = await makeSource(testJson.replace('One', 'Two'), 2)
    second.entry.files[0].sha256 = sha('wrong')
    await expect(store.installFromDirectory(second.root, second.entry)).rejects.toThrow(
      'hash mismatch: tests/t1/test.json'
    )
    expect((await store.getTest('t1')).title).toBe('One')
    expect((await store.listInstalled()).length).toBe(1)
  })

  it('rejects unsafe and missing files', async () => {
    const store = createContentStore(join(tmp, 'content'))
    const { root, entry } = await makeSource(testJson)
    await expect(
      store.installFromDirectory(root, {
        ...entry,
        files: [...entry.files, { ...entry.files[0], path: 'tests/other/x' }]
      })
    ).rejects.toThrow('unsafe path: tests/other/x')
    await expect(
      store.installFromDirectory(root, {
        ...entry,
        files: [...entry.files, { ...entry.files[0], path: 'tests/t1/no.json' }]
      })
    ).rejects.toThrow('missing file: tests/t1/no.json')
  })

  it('lists an invalid test.json as invalid', async () => {
    const store = createContentStore(join(tmp, 'content'))
    const { root, entry } = await makeSource(
      JSON.stringify({ id: 't1', title: 'Bad', reading: {} })
    )
    await store.installFromDirectory(root, entry)
    const [listed] = await store.listInstalled()
    expect(listed).toMatchObject({ id: 't1', title: 'Bad', valid: false, sections: ['reading'] })
    expect(listed.errors.length).toBeGreaterThan(0)
    await expect(store.getTest('t1')).rejects.toThrow('Test is invalid: t1')
    await expect(store.getTest('zz')).rejects.toThrow('Test not found: zz')
  })

  it('refuses assets outside the test folder', () => {
    const store = createContentStore(join(tmp, 'content'))
    expect(store.resolveAsset('t1', '../../x')).toBeNull()
    expect(store.resolveAsset('t1', 'images/a.svg')).toBe(join(tmp, 'content/t1/images/a.svg'))
  })

  it('imports a folder and reports failures per entry', async () => {
    const store = createContentStore(join(tmp, 'content'))
    const { root, entry } = await makeSource(testJson)
    const bad = { ...entry, id: 't2', files: [{ ...entry.files[0], path: 'tests/t2/test.json' }] }
    await writeFile(
      join(root, 'manifest.json'),
      JSON.stringify({ formatVersion: 1, tests: [entry, bad] })
    )
    const report = await store.importFolder(root)
    expect(report.installed).toEqual(['t1'])
    expect(report.failed).toEqual([{ id: 't2', error: 'missing file: tests/t2/test.json' }])
    const empty = await mkdtemp(join(tmpdir(), 'ielts-empty-'))
    expect((await store.importFolder(empty)).failed[0].error).toBe(
      'No test.json found in this folder'
    )
  })
})

describe('content store edge cases', () => {
  it('requires test.json in the entry', async () => {
    const store = createContentStore(join(tmp, 'content'))
    const { root, entry } = await makeSource(testJson)
    await expect(store.installFromDirectory(root, { ...entry, files: [] })).rejects.toThrow(
      'missing file: tests/t1/test.json'
    )
  })

  it('rejects symlinks in the source', async () => {
    const store = createContentStore(join(tmp, 'content'))
    const { root, entry } = await makeSource(testJson)
    await writeFile(join(tmp, 'outside.json'), testJson)
    await symlink(join(tmp, 'outside.json'), join(root, 'tests/t1/link.json'))
    const files = [...entry.files, { ...entry.files[0], path: 'tests/t1/link.json' }]
    await expect(store.installFromDirectory(root, { ...entry, files })).rejects.toThrow(
      'unsafe path: tests/t1/link.json'
    )
  })

  it('treats unparseable test.json as invalid and removes leftovers', async () => {
    const content = join(tmp, 'content')
    await mkdir(join(content, 'bad'), { recursive: true })
    await writeFile(join(content, 'bad/test.json'), '{"x')
    await mkdir(join(content, '.staging-x-1'), { recursive: true })
    const store = createContentStore(content)
    await expect(store.getTest('bad')).rejects.toThrow('Test is invalid: bad')
    await store.listInstalled()
    expect((await readdir(content)).sort()).toEqual(['bad'])
  })

  it('allows names that merely start with two dots', () => {
    expect(safeJoin('/a', '..foo/x')).toBe(join('/a', '..foo/x'))
  })
})

describe('list', () => {
  it('keeps the full exam id and drops the session', async () => {
    const store = createAttemptStore(tmp)
    await store.save({ ...attempt('a', '2026-01-01'), fullExamId: 'fx1' })
    const [summary] = await store.list()
    expect(summary.fullExamId).toBe('fx1')
    expect('session' in summary).toBe(false)
  })
})

describe('inProgressFor', () => {
  it('only returns unfinished attempts of the given test', async () => {
    const store = createAttemptStore(tmp)
    await store.save({ ...attempt('a', '2026-01-01'), testId: 'one' })
    await store.save({ ...attempt('b', '2026-01-02'), testId: 'two' })
    expect((await store.inProgressFor('one'))?.id).toBe('a')
    expect(await store.inProgressFor('three')).toBeNull()
  })

  it('skips full exam attempts', async () => {
    const store = createAttemptStore(tmp)
    await store.save({ ...attempt('a', '2026-01-01'), testId: 'one', fullExamId: 'fx1' })
    expect(await store.inProgressFor('one')).toBeNull()
    expect(await store.inProgress()).toBeNull()
    await store.save({ ...attempt('b', '2026-01-02'), testId: 'one' })
    expect((await store.inProgress())?.id).toBe('b')
    expect((await store.inProgressFor('one'))?.id).toBe('b')
  })
})
