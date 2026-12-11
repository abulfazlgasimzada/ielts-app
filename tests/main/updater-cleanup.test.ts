import { createHash } from 'node:crypto'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import type { FetchLike } from '../../src/main/content/updater'

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>()
  return {
    ...actual,
    rm: (path: string, ...rest: unknown[]) =>
      String(path).includes('ielts-dl-')
        ? Promise.reject(new Error('EPERM'))
        : (actual.rm as (...a: unknown[]) => Promise<void>)(path, ...rest)
  }
})

const { createContentStore } = await import('../../src/main/content/store')
const { installEntries } = await import('../../src/main/content/updater')

it('still reports installed entries when the temp dir cannot be removed', async () => {
  const body = JSON.stringify({ formatVersion: 1, id: 't1', title: 'T', kind: 'academic' })
  const sha256 = createHash('sha256').update(body).digest('hex')
  const entry = {
    id: 't1',
    title: 'T',
    kind: 'academic' as const,
    sections: [],
    version: 1,
    files: [{ path: 'tests/t1/test.json', sha256, size: Buffer.byteLength(body) }]
  }
  const store = createContentStore(join(await mkdtemp(join(tmpdir(), 'ielts-')), 'content'))
  const bytes = Buffer.from(body)
  const fetchImpl: FetchLike = async () => ({
    ok: true,
    status: 200,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    text: async () => body
  })
  const report = await installEntries(
    'https://example.test/manifest.json',
    [entry],
    store,
    fetchImpl,
    () => {}
  )
  expect(report).toEqual({ installed: ['t1'], failed: [] })
})
