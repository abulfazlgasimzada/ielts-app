import { randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

export async function writeJsonAtomic(file: string, data: unknown): Promise<void> {
  await mkdir(dirname(file), { recursive: true })
  const temp = `${file}.${randomBytes(4).toString('hex')}.tmp`
  try {
    await writeFile(temp, JSON.stringify(data, null, 2))
    await rename(temp, file)
  } catch (err) {
    await rm(temp, { force: true })
    throw err
  }
}

// Windows Notepad may save "UTF-8 with BOM"
export function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
}

export async function readJsonSafe<T>(
  file: string,
  parse: (x: unknown) => T | null
): Promise<T | null> {
  let json: unknown
  try {
    json = JSON.parse(stripBom(await readFile(file, 'utf8')))
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT')
      console.warn(`skipping unreadable file ${file}`)
    return null
  }
  const parsed = parse(json)
  if (parsed === null) console.warn(`skipping invalid file ${file}`)
  return parsed
}
