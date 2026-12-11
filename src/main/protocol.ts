import { net, protocol } from 'electron'
import { pathToFileURL } from 'node:url'
import type { ContentStore } from './content/store'

const scheme = 'ielts-content'

export function registerContentScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
  ])
}

export function registerContentProtocol(store: ContentStore): void {
  protocol.handle(scheme, (request) => {
    const [id, ...rest] = new URL(request.url).pathname.split('/').filter(Boolean)
    const file = id ? store.resolveAsset(id, rest.map(decodeURIComponent).join('/')) : null
    if (file === null) return new Response('Not found', { status: 404 })
    return net.fetch(pathToFileURL(file).toString())
  })
}
