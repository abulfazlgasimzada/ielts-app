import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ManifestEntry } from '../../src/shared/content/schema'
import { createContentStore } from '../../src/main/content/store'

async function source(id: string): Promise<[string, ManifestEntry]> {
  const text = JSON.stringify({ formatVersion: 1, id, title: 'T', kind: 'academic' })
  const root = await mkdtemp(join(tmpdir(), 'ielts-src-'))
  await mkdir(join(root, 'tests', id), { recursive: true })
  await writeFile(join(root, 'tests', id, 'test.json'), text)
  const sha256 = createHash('sha256').update(text).digest('hex')
  const files = [{ path: `tests/${id}/test.json`, sha256, size: Buffer.byteLength(text) }]
  return [root, { id, title: 'T', kind: 'academic', sections: [], version: 1, files }]
}

describe('installing the same test twice at once', () => {
  it('finishes both installs and leaves one clean copy', async () => {
    const dir = join(await mkdtemp(join(tmpdir(), 'ielts-')), 'content')
    const store = createContentStore(dir)
    const [rootA, entry] = await source('t1')
    const [rootB] = await source('t1')
    await Promise.all([
      store.installFromDirectory(rootA, entry),
      store.installFromDirectory(rootB, entry)
    ])
    expect((await store.listInstalled()).map((t) => t.id)).toEqual(['t1'])
    expect(await readdir(dir)).toEqual(['t1'])
  })
})
