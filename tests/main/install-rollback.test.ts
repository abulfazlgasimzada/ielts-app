import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ManifestEntry } from '../../src/shared/content/schema'

const failure = vi.hoisted(() => ({ armed: false }))

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>()
  return {
    ...actual,
    rename: (from: string, to: string) => {
      if (failure.armed && String(from).includes('.staging-') && !String(to).endsWith('.meta.json'))
        return Promise.reject(new Error('disk full'))
      return actual.rename(from, to)
    }
  }
})

const { createContentStore } = await import('../../src/main/content/store')

async function source(title: string, version: number): Promise<[string, ManifestEntry]> {
  const body = JSON.stringify({ formatVersion: 1, id: 't1', title, kind: 'academic' })
  const root = await mkdtemp(join(tmpdir(), 'ielts-src-'))
  await mkdir(join(root, 'tests/t1'), { recursive: true })
  await writeFile(join(root, 'tests/t1/test.json'), body)
  const sha256 = createHash('sha256').update(body).digest('hex')
  const files = [{ path: 'tests/t1/test.json', sha256, size: Buffer.byteLength(body) }]
  return [root, { id: 't1', title, kind: 'academic', sections: [], version, files }]
}

describe('install rollback', () => {
  beforeEach(() => {
    failure.armed = false
  })

  it('restores the old version when the final rename fails', async () => {
    const store = createContentStore(join(await mkdtemp(join(tmpdir(), 'ielts-')), 'content'))
    await store.installFromDirectory(...(await source('One', 1)))
    failure.armed = true
    await expect(store.installFromDirectory(...(await source('Two', 2)))).rejects.toThrow(
      'disk full'
    )
    failure.armed = false
    expect((await store.getTest('t1')).title).toBe('One')
  })
})
