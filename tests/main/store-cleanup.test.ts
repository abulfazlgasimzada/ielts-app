import { mkdir, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>()
  return {
    ...actual,
    rm: (path: string, options?: Parameters<typeof actual.rm>[1]) =>
      String(path).includes('.staging-')
        ? Promise.reject(Object.assign(new Error('operation not permitted'), { code: 'EPERM' }))
        : actual.rm(path, options)
  }
})

const { createContentStore } = await import('../../src/main/content/store')

it('stays usable when a leftover directory cannot be removed', async () => {
  const dir = join(await mkdtemp(join(tmpdir(), 'ielts-')), 'content')
  await mkdir(join(dir, '.staging-t1-abcd'), { recursive: true })
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  await expect(createContentStore(dir).listInstalled()).resolves.toEqual([])
})
