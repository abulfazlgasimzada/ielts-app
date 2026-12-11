import { createHash } from 'node:crypto'
import { mkdtemp, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Manifest, ManifestEntry } from '../../src/shared/content/schema'
import { createContentStore, type ContentStore } from '../../src/main/content/store'
import {
  diffManifest,
  fetchManifest,
  installEntries,
  type FetchLike
} from '../../src/main/content/updater'

const manifestUrl = 'https://example.test/content/manifest.json'

function entryFor(id: string, version: number, body: string): ManifestEntry {
  const sha256 = createHash('sha256').update(body).digest('hex')
  const files = [{ path: `tests/${id}/test.json`, sha256, size: Buffer.byteLength(body) }]
  return { id, title: id, kind: 'academic', sections: [], version, files }
}

const testBody = (id: string, title: string): string =>
  JSON.stringify({ formatVersion: 1, id, title, kind: 'academic' })

function fakeFetch(files: Record<string, string>): FetchLike {
  return async (url) => {
    const body = files[url]
    const bytes = Buffer.from(body ?? '')
    return {
      ok: body !== undefined,
      status: body !== undefined ? 200 : 404,
      arrayBuffer: async () =>
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
      text: async () => body ?? ''
    }
  }
}

const newStore = async (): Promise<ContentStore> =>
  createContentStore(join(await mkdtemp(join(tmpdir(), 'ielts-')), 'content'))

describe('diffManifest', () => {
  it('marks new, update and installed entries in manifest order', async () => {
    const store = await newStore()
    const manifest: Manifest = {
      formatVersion: 1,
      tests: [
        entryFor('a', 2, testBody('a', 'A')),
        entryFor('b', 1, testBody('b', 'B')),
        entryFor('c', 1, '{}')
      ]
    }
    const installed = [
      { id: 'a', version: 1 },
      { id: 'b', version: 1 }
    ].map((t) => ({
      ...t,
      title: t.id,
      kind: 'academic' as const,
      sections: [],
      valid: true,
      errors: [],
      examEligible: false
    }))
    expect(diffManifest(manifest, installed).map((i) => [i.entry.id, i.status])).toEqual([
      ['a', 'update'],
      ['b', 'installed'],
      ['c', 'new']
    ])
    expect(await store.listInstalled()).toEqual([])
  })
})

describe('fetchManifest', () => {
  it('reports an unreachable source', async () => {
    const offline: FetchLike = () => Promise.reject(new Error('ENOTFOUND'))
    await expect(fetchManifest(manifestUrl, offline)).rejects.toThrow(
      'Could not reach content source'
    )
  })

  it('reports a 404', async () => {
    await expect(fetchManifest(manifestUrl, fakeFetch({}))).rejects.toThrow(
      'Content source returned 404'
    )
  })

  it('reports an invalid manifest', async () => {
    const fetchImpl = fakeFetch({ [manifestUrl]: '{"formatVersion": 1}' })
    await expect(fetchManifest(manifestUrl, fetchImpl)).rejects.toThrow(
      /^Content manifest is invalid: /
    )
  })
})

describe('installEntries', () => {
  it('installs entries and reports progress up to the total', async () => {
    const store = await newStore()
    const a = entryFor('a', 1, testBody('a', 'A'))
    const b = entryFor('b', 1, testBody('b', 'B'))
    const fetchImpl = fakeFetch({
      'https://example.test/content/tests/a/test.json': testBody('a', 'A'),
      'https://example.test/content/tests/b/test.json': testBody('b', 'B')
    })
    const progress: { id: string; done: number; total: number }[] = []
    const report = await installEntries(manifestUrl, [a, b], store, fetchImpl, (p) =>
      progress.push(p)
    )
    expect(report).toEqual({ installed: ['a', 'b'], failed: [] })
    expect(progress.filter((p) => p.id === 'b')).toEqual([
      { id: 'b', done: 0, total: 1 },
      { id: 'b', done: 1, total: 1 }
    ])
  })

  it('fails a corrupted entry and keeps the old version', async () => {
    const store = await newStore()
    const oldB = entryFor('b', 1, testBody('b', 'Old'))
    const oldFetch = fakeFetch({
      'https://example.test/content/tests/b/test.json': testBody('b', 'Old')
    })
    await installEntries(manifestUrl, [oldB], store, oldFetch, () => {})

    const a = entryFor('a', 1, testBody('a', 'A'))
    const b = entryFor('b', 2, testBody('b', 'New'))
    const fetchImpl = fakeFetch({
      'https://example.test/content/tests/a/test.json': testBody('a', 'A'),
      'https://example.test/content/tests/b/test.json': 'corrupted'
    })
    const report = await installEntries(manifestUrl, [a, b], store, fetchImpl, () => {})
    expect(report.installed).toEqual(['a'])
    expect(report.failed).toEqual([{ id: 'b', error: expect.stringMatching(/hash mismatch/) }])
    expect((await store.getTest('b')).title).toBe('Old')
  })

  it('fails with a readable error on a missing file and when offline', async () => {
    const store = await newStore()
    const a = entryFor('a', 1, testBody('a', 'A'))
    const missing = await installEntries(manifestUrl, [a], store, fakeFetch({}), () => {})
    expect(missing.failed).toEqual([{ id: 'a', error: 'Download failed (404): tests/a/test.json' }])
    const offline: FetchLike = () => Promise.reject(new Error('down'))
    const report = await installEntries(manifestUrl, [a], store, offline, () => {})
    expect(report.failed).toEqual([{ id: 'a', error: 'Could not reach content source' }])
  })

  it('rejects unsafe paths without downloading or writing', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'ielts-'))
    const store = createContentStore(join(dir, 'content'))
    const evil = entryFor('evil', 1, 'x')
    evil.files[0].path = '../../evil'
    let calls = 0
    const fetchImpl: FetchLike = (url) => {
      calls++
      return fakeFetch({})(url)
    }
    const report = await installEntries(manifestUrl, [evil], store, fetchImpl, () => {})
    expect(report.failed[0].error).toContain('unsafe path')
    expect(calls).toBe(0)
    expect(await readdir(dir)).toEqual([])
  })
})

describe('installEntries download checks', () => {
  it('rejects a file larger than the manifest size', async () => {
    const store = await newStore()
    const entry = entryFor('big', 1, testBody('big', 'B'))
    entry.files[0].size = 5
    const fetchImpl = fakeFetch({
      [`https://example.test/content/tests/big/test.json`]: testBody('big', 'B')
    })
    const report = await installEntries(manifestUrl, [entry], store, fetchImpl, () => {})
    expect(report.failed).toEqual([{ id: 'big', error: 'Download too large: tests/big/test.json' }])
  })

  it('rejects early when content-length is larger than the manifest size', async () => {
    const store = await newStore()
    const entry = entryFor('big', 1, testBody('big', 'B'))
    const fetchImpl: FetchLike = async () => ({
      ok: true,
      status: 200,
      headers: { get: () => '999999' },
      arrayBuffer: async () => {
        throw new Error('should not be read')
      },
      text: async () => ''
    })
    const report = await installEntries(manifestUrl, [entry], store, fetchImpl, () => {})
    expect(report.failed[0].error).toBe('Download too large: tests/big/test.json')
  })
})
