import { protocol } from 'electron'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname } from 'node:path'
import { Readable } from 'node:stream'
import { parseRange } from './content/range'
import type { ContentStore } from './content/store'

const scheme = 'ielts-content'

const mimeTypes: Record<string, string> = {
  '.json': 'application/json',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg'
}

export function registerContentScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
  ])
}

export function registerContentProtocol(store: ContentStore): void {
  protocol.handle(scheme, async (request) => {
    const [id, ...rest] = new URL(request.url).pathname.split('/').filter(Boolean)
    let file: string | null = null
    try {
      file = id ? store.resolveAsset(id, rest.map(decodeURIComponent).join('/')) : null
    } catch {
      // malformed percent-encoding
    }
    if (file === null) return new Response('Not found', { status: 404 })
    const size = await stat(file).then(
      (info) => (info.isFile() ? info.size : null),
      () => null
    )
    if (size === null) return new Response('Not found', { status: 404 })
    const headers: Record<string, string> = {
      'Accept-Ranges': 'bytes',
      'Content-Type': mimeTypes[extname(file).toLowerCase()] ?? 'application/octet-stream'
    }
    const range = parseRange(request.headers.get('range'), size)
    if (range === 'invalid') {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } })
    }
    const { start, end } = range ?? { start: 0, end: size - 1 }
    headers['Content-Length'] = String(size === 0 ? 0 : end - start + 1)
    if (range) headers['Content-Range'] = `bytes ${start}-${end}/${size}`
    const body =
      size === 0 ? null : (Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream)
    return new Response(body, { status: range ? 206 : 200, headers })
  })
}
