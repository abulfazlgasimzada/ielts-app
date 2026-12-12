import { createServer } from 'node:http'
import type { Server } from 'node:http'

// A stand-in for the GitHub "latest release" endpoint. The app is pointed at it with
// IELTS_RELEASES_URL (only honoured when the app is not packaged, see src/main/index.ts).
export type FakeRelease = { url: string; close(): Promise<void> }

export async function startFakeRelease(version = '9.9.9'): Promise<FakeRelease> {
  const server: Server = createServer((req, res) => {
    req.resume()
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(
      JSON.stringify({
        tag_name: `v${version}`,
        html_url: `https://github.com/abulfazlgasimzada/ielts-app/releases/tag/v${version}`,
        prerelease: false,
        draft: false
      })
    )
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('fake release has no port')
  return {
    url: `http://127.0.0.1:${address.port}/latest`,
    close: () => new Promise<void>((done) => server.close(() => done()))
  }
}
