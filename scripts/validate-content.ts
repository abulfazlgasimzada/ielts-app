import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { validateManifest, validateTest } from '../src/shared/content/validate'
import type { Manifest, ManifestFile } from '../src/shared/content/schema'

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name)
    return entry.isDirectory() ? listFiles(full) : [full]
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

function writeHashes(root: string): void {
  const manifestPath = join(root, 'manifest.json')
  const manifest = readJson(manifestPath) as Manifest
  for (const entry of manifest.tests) {
    const testDir = join(root, 'tests', entry.id)
    entry.files = listFiles(testDir)
      .map((file) => describeFile(root, file))
      .sort((a, b) => a.path.localeCompare(b.path))
  }
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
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

function checkTestFile(root: string, id: string): string[] {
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
  return result.test.id === id ? [] : [`id: test says "${result.test.id}", manifest says "${id}"`]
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

  if (shouldWriteHashes) writeHashes(root)

  const parsed = validateManifest(readJson(join(root, 'manifest.json')))
  if (!parsed.ok) {
    console.log('✗ manifest.json')
    parsed.errors.forEach((error) => console.log(`  ${error}`))
    return 1
  }

  let failed = false
  for (const entry of parsed.manifest.tests) {
    const errors = [...checkFiles(root, entry.files), ...checkTestFile(root, entry.id)]
    console.log(`${errors.length === 0 ? '✓' : '✗'} ${entry.id}`)
    errors.forEach((error) => console.log(`  ${error}`))
    if (errors.length > 0) failed = true
  }
  return failed ? 1 : 0
}

process.exitCode = main()
