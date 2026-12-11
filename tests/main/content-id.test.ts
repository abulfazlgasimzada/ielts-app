import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ManifestEntry } from '../../src/shared/content/schema'
import { createContentStore } from '../../src/main/content/store'

const body = (id: string): string =>
  JSON.stringify({ formatVersion: 1, id, title: 'T', kind: 'academic' })

async function source(folderId: string, innerId: string): Promise<[string, ManifestEntry]> {
  const text = body(innerId)
  const root = await mkdtemp(join(tmpdir(), 'ielts-src-'))
  await mkdir(join(root, 'tests', folderId), { recursive: true })
  await writeFile(join(root, 'tests', folderId, 'test.json'), text)
  const sha256 = createHash('sha256').update(text).digest('hex')
  const files = [{ path: `tests/${folderId}/test.json`, sha256, size: Buffer.byteLength(text) }]
  return [root, { id: folderId, title: 'T', kind: 'academic', sections: [], version: 1, files }]
}

const newDir = async (): Promise<string> => join(await mkdtemp(join(tmpdir(), 'ielts-')), 'content')

describe('test id vs folder', () => {
  it('marks a mismatched test invalid and refuses to load it', async () => {
    const dir = await newDir()
    await mkdir(join(dir, 'folder-a'), { recursive: true })
    await writeFile(join(dir, 'folder-a', 'test.json'), body('other'))
    const store = createContentStore(dir)
    const [item] = await store.listInstalled()
    expect(item.valid).toBe(false)
    expect(item.errors).toEqual(['Test id "other" does not match its folder "folder-a"'])
    await expect(store.getTest('folder-a')).rejects.toThrow('Test is invalid: folder-a')
  })

  it('rejects an install whose test.json id differs from the manifest', async () => {
    const store = createContentStore(await newDir())
    const [root, entry] = await source('t1', 't2')
    await expect(store.installFromDirectory(root, entry)).rejects.toThrow(
      'test id does not match manifest: t1'
    )
    expect(await store.listInstalled()).toEqual([])
  })
})

describe('symlinks', () => {
  it('rejects a file reached through a symlinked directory', async () => {
    const store = createContentStore(await newDir())
    const [real, entry] = await source('t1', 't1')
    const root = await mkdtemp(join(tmpdir(), 'ielts-link-'))
    await symlink(join(real, 'tests'), join(root, 'tests'))
    await expect(store.installFromDirectory(root, entry)).rejects.toThrow('unsafe path')
  })
})
