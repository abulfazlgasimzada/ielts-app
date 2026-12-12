import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createContentStore } from '../../src/main/content/store'

type Json = Record<string, unknown>

function makeTest(id = 'my-test', src = 'images/chart.png'): Json {
  return {
    formatVersion: 1,
    id,
    title: 'My test',
    kind: 'academic',
    writing: {
      tasks: [
        {
          id: 'w1',
          number: 1,
          title: 'Task 1',
          minWords: 150,
          prompt: [{ id: 'p1', type: 'image', src, alt: 'A chart' }]
        },
        {
          id: 'w2',
          number: 2,
          title: 'Task 2',
          minWords: 250,
          prompt: [{ id: 'p1', type: 'paragraph', text: 'Discuss.' }]
        }
      ]
    }
  }
}

async function put(dir: string, rel: string, body: string | Json): Promise<void> {
  const file = join(dir, rel)
  await mkdir(join(file, '..'), { recursive: true })
  await writeFile(file, typeof body === 'string' ? body : JSON.stringify(body))
}

async function setup(): Promise<{ src: string; store: ReturnType<typeof createContentStore> }> {
  const base = await mkdtemp(join(tmpdir(), 'ielts-nm-'))
  return { src: join(base, 'src'), store: createContentStore(join(base, 'content')) }
}

describe('import without a manifest', () => {
  it('imports a single test folder', async () => {
    const { src, store } = await setup()
    await put(src, 'test.json', makeTest())
    await put(src, 'images/chart.png', 'png')
    const report = await store.importFolder(src)
    expect(report).toEqual({ installed: ['my-test'], failed: [] })
    expect((await store.listInstalled())[0]).toMatchObject({ id: 'my-test', valid: true })
    expect(store.resolveAsset('my-test', 'images/chart.png')).not.toBeNull()
  })

  it('accepts a test.json saved with a UTF-8 BOM', async () => {
    const { src, store } = await setup()
    await put(src, 'test.json', '﻿' + JSON.stringify(makeTest()))
    await put(src, 'images/chart.png', 'png')
    expect(await store.importFolder(src)).toEqual({ installed: ['my-test'], failed: [] })
  })

  it('imports every subfolder with a test.json, including tests/*', async () => {
    const { src, store } = await setup()
    await put(src, 'a/test.json', makeTest('a-test'))
    await put(src, 'a/images/chart.png', 'x')
    await put(src, 'tests/b/test.json', makeTest('b-test'))
    await put(src, 'tests/b/images/chart.png', 'x')
    const report = await store.importFolder(src)
    expect(report.installed.sort()).toEqual(['a-test', 'b-test'])
    expect(report.failed).toEqual([])
  })

  it('re-import replaces the installed test', async () => {
    const { src, store } = await setup()
    await put(src, 'test.json', makeTest())
    await put(src, 'images/chart.png', 'x')
    await store.importFolder(src)
    await put(src, 'test.json', { ...makeTest(), title: 'Changed' })
    await store.importFolder(src)
    const list = await store.listInstalled()
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ title: 'Changed', version: 2 })
  })

  it('reports a missing image', async () => {
    const { src, store } = await setup()
    await put(src, 'test.json', makeTest())
    const report = await store.importFolder(src)
    expect(report.installed).toEqual([])
    expect(report.failed[0].error).toBe('Missing file: images/chart.png')
  })

  it('reports bad JSON readably', async () => {
    const { src, store } = await setup()
    await put(src, 'test.json', '{ nope')
    const report = await store.importFolder(src)
    expect(report.failed[0].error).toMatch(/^test\.json: .*not valid JSON/)
  })

  it('reports validation errors as path: message', async () => {
    const { src, store } = await setup()
    const bad = makeTest()
    ;(bad.writing as { tasks: Json[] }).tasks[1].minWords = 100
    await put(src, 'test.json', bad)
    await put(src, 'images/chart.png', 'x')
    const report = await store.importFolder(src)
    expect(report.failed[0].error).toContain('test.json: writing.tasks[1].minWords')
  })

  it('rejects an invalid id', async () => {
    const { src, store } = await setup()
    await put(src, 'test.json', makeTest('Bad_ID'))
    const report = await store.importFolder(src)
    expect(report.failed[0].error).toMatch(/^test\.json: id/)
  })

  it('rejects a path traversal in src', async () => {
    const { src, store } = await setup()
    await put(src, 'test.json', makeTest('my-test', '../secret.png'))
    await put(src, '../secret.png', 'x')
    const report = await store.importFolder(src)
    expect(report.installed).toEqual([])
    expect(report.failed).toHaveLength(1)
  })

  it('says so when there is no test.json', async () => {
    const { src, store } = await setup()
    await mkdir(src, { recursive: true })
    const report = await store.importFolder(src)
    expect(report.failed[0].error).toBe('No test.json found in this folder')
  })

  it('still uses the manifest when one exists', async () => {
    const { src, store } = await setup()
    await put(src, 'manifest.json', { formatVersion: 1, tests: [] })
    await put(src, 'test.json', makeTest())
    expect(await store.importFolder(src)).toEqual({ installed: [], failed: [] })
  })
})
