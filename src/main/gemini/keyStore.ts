import { randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

// Electron's safeStorage fits this shape.
export type SecretBox = {
  isEncryptionAvailable(): boolean
  encryptString(s: string): Buffer
  decryptString(b: Buffer): string
  getSelectedStorageBackend?(): string
}

export type KeyStore = {
  has(): Promise<boolean>
  get(): Promise<string | null>
  set(key: string): Promise<void>
  remove(): Promise<void>
}

export function createKeyStore(file: string, box: SecretBox): KeyStore {
  async function get(): Promise<string | null> {
    let raw: Buffer
    try {
      raw = await readFile(file)
    } catch {
      return null
    }
    try {
      const key = box.decryptString(raw)
      return key === '' ? null : key
    } catch {
      return null
    }
  }

  return {
    async has() {
      return (await get()) !== null
    },
    get,
    async set(rawKey) {
      const key = rawKey.trim()
      if (key === '') throw new Error('The key is empty')
      if (!box.isEncryptionAvailable() || box.getSelectedStorageBackend?.() === 'basic_text') {
        throw new Error('Secure storage is not available on this computer')
      }
      await mkdir(dirname(file), { recursive: true })
      const temp = `${file}.${randomBytes(4).toString('hex')}.tmp`
      try {
        await writeFile(temp, box.encryptString(key), { mode: 0o600 })
        await rename(temp, file)
      } catch (err) {
        await rm(temp, { force: true })
        throw err
      }
    },
    async remove() {
      await rm(file, { force: true })
    }
  }
}
