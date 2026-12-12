import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { validateManifest, validateTest } from '../src/shared/content/validate'
import type {
  Block,
  Manifest,
  ManifestEntry,
  ManifestFile,
  QuestionGroup,
  Test
} from '../src/shared/content/schema'

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith('.') || entry.name === 'Thumbs.db') return []
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return listFiles(full)
    return entry.isFile() ? [full] : []
  })
}

function describeFile(root: string, file: string): ManifestFile {
  const bytes = readFileSync(file)
  return {
    path: relative(root, file).split('\\').join('/'),
    sha256: createHash('sha256').update(bytes).digest('hex'),
    size: bytes.length
  }
}

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, 'utf8'))
}

function readSections(testFile: string): ManifestEntry['sections'] | null {
  if (!existsSync(testFile)) return null
  try {
    const test = readJson(testFile) as Partial<Test>
    const sections: ManifestEntry['sections'] = []
    if (test.reading) sections.push('reading')
    if (test.listening) sections.push('listening')
    if (test.writing) sections.push('writing')
    return sections.length > 0 ? sections : null
  } catch {
    return null
  }
}

function writeHashes(root: string, manifest: Manifest): void {
  for (const entry of manifest.tests) {
    const testDir = join(root, 'tests', entry.id)
    if (!existsSync(testDir)) continue
    entry.sections = readSections(join(testDir, 'test.json')) ?? entry.sections
    entry.files = listFiles(testDir)
      .map((file) => describeFile(root, file))
      .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  }
  writeFileSync(join(root, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
}

function checkFiles(root: string, files: ManifestFile[]): string[] {
  const errors: string[] = []
  for (const file of files) {
    const full = join(root, file.path)
    if (!existsSync(full) || !statSync(full).isFile()) {
      errors.push(`${file.path}: file is missing`)
      continue
    }
    const actual = describeFile(root, full)
    if (actual.size !== file.size)
      errors.push(`${file.path}: size is ${actual.size}, manifest says ${file.size}`)
    if (actual.sha256 !== file.sha256)
      errors.push(`${file.path}: sha256 does not match the manifest`)
  }
  return errors
}

function imageSources(test: Test): string[] {
  const fromBlocks = (blocks: Block[]): string[] =>
    blocks.flatMap((block) => (block.type === 'image' ? [block.src] : []))
  const fromGroups = (groups: QuestionGroup[]): string[] =>
    groups.flatMap((group) => (group.type === 'diagram-label' ? [group.image.src] : []))
  return [
    ...(test.reading?.passages ?? []).flatMap((passage) => [
      ...fromBlocks(passage.blocks),
      ...fromGroups(passage.groups)
    ]),
    ...(test.listening?.parts ?? []).flatMap((part) => [
      ...fromBlocks(part.transcript ?? []),
      ...fromGroups(part.groups)
    ]),
    ...(test.writing?.tasks ?? []).flatMap((task) => [
      ...fromBlocks(task.prompt),
      ...fromBlocks(task.sampleAnswer ?? [])
    ])
  ]
}

function audioSources(test: Test): string[] {
  return (test.listening?.parts ?? []).map((part) => part.audio.src)
}

function checkAssets(root: string, entry: ManifestEntry, test: Test): string[] {
  const listed = entry.files.map((file) => file.path)
  const check = (kind: string, src: string): string[] => {
    const path = `tests/${entry.id}/${src}`
    if (!existsSync(join(root, path))) return [`missing ${kind}: ${src}`]
    return listed.includes(path) ? [] : [`${kind} not in manifest files: ${src}`]
  }
  return [
    ...imageSources(test).flatMap((src) => check('image', src)),
    ...audioSources(test).flatMap((src) => check('audio', src))
  ]
}

function checkTestFile(root: string, entry: ManifestEntry): string[] {
  const id = entry.id
  const testPath = join(root, 'tests', id, 'test.json')
  if (!existsSync(testPath)) return [`tests/${id}/test.json: file is missing`]
  let json: unknown
  try {
    json = readJson(testPath)
  } catch (error) {
    return [`tests/${id}/test.json: ${(error as Error).message}`]
  }
  const result = validateTest(json)
  if (!result.ok) return result.errors
  if (result.test.id !== id) return [`id: test says "${result.test.id}", manifest says "${id}"`]
  return checkAssets(root, entry, result.test)
}

function validateManifestShape(json: unknown): Manifest | null {
  const tests = (json as { tests?: unknown } | null)?.tests
  return Array.isArray(tests) ? (json as Manifest) : null
}

function main(): number {
  const args = process.argv.slice(2)
  const shouldWriteHashes = args.includes('--write-hashes')
  const folder = args.find((arg) => !arg.startsWith('--'))
  if (!folder) {
    console.error('usage: validate-content <folder> [--write-hashes]')
    return 2
  }
  const root = resolve(folder)

  let manifestJson: unknown
  try {
    manifestJson = readJson(join(root, 'manifest.json'))
  } catch (error) {
    console.log('✗ manifest.json')
    console.log(`  ${(error as Error).message}`)
    return 1
  }

  if (shouldWriteHashes) {
    const draft = validateManifestShape(manifestJson)
    if (draft) writeHashes(root, draft)
  }

  const parsed = validateManifest(manifestJson)
  if (!parsed.ok) {
    console.log('✗ manifest.json')
    parsed.errors.forEach((error) => console.log(`  ${error}`))
    return 1
  }

  let failed = false
  for (const entry of parsed.manifest.tests) {
    const errors = [...checkFiles(root, entry.files), ...checkTestFile(root, entry)]
    console.log(`${errors.length === 0 ? '✓' : '✗'} ${entry.id}`)
    errors.forEach((error) => console.log(`  ${error}`))
    if (errors.length > 0) failed = true
  }
  return failed ? 1 : 0
}

process.exitCode = main()
