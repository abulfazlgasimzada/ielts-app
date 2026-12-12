import type { SecretBox } from './keyStore'

// Stand-in for Electron's safeStorage in end-to-end runs and screenshots. On a CI machine or a
// fresh macOS account safeStorage can be unavailable or ask for keychain access, which would make
// the tests flaky. index.ts uses this only when IELTS_E2E_PLAIN_KEYS is set AND the app is not
// packaged, so a released build can never store a key without real encryption. It only
// scrambles the text so the file is not the plain key; it is not encryption.
export const plainBox: SecretBox = {
  isEncryptionAvailable: () => true,
  encryptString: (s) => Buffer.from(Buffer.from(s, 'utf8').reverse().toString('base64')),
  decryptString: (b) => Buffer.from(Buffer.from(b.toString(), 'base64').reverse()).toString('utf8')
}
