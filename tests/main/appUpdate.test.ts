import { afterEach, describe, expect, it, vi } from 'vitest'
import { checkLatestRelease, compareVersions, createUpdateChecker } from '../../src/main/appUpdate'
import type { HttpLike } from '../../src/main/http'

const release = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  tag_name: 'v1.1.0',
  html_url: 'https://github.com/abulfazlgasimzada/ielts-app/releases/tag/v1.1.0',
  prerelease: false,
  draft: false,
  ...over
})

function httpWith(body: unknown, status = 200): ReturnType<typeof vi.fn> & HttpLike {
  return vi.fn(async () => ({ ok: status >= 200 && status < 300, status, json: async () => body }))
}

afterEach(() => {
  vi.useRealTimers()
})

describe('compareVersions', () => {
  it('compares numbers, not strings', () => {
    expect(compareVersions('v1.2.0', '1.10.0')).toBeLessThan(0)
    expect(compareVersions('2.0.0', '1.9.9')).toBeGreaterThan(0)
    expect(compareVersions('1.0.0', 'v1.0.0')).toBe(0)
  })

  it('sorts a prerelease below the release', () => {
    expect(compareVersions('1.0.0', '1.0.0-beta.1')).toBeGreaterThan(0)
    expect(compareVersions('1.0.0-beta.1', '1.0.0')).toBeLessThan(0)
  })
})

describe('checkLatestRelease', () => {
  it('returns a newer release and sends the GitHub headers', async () => {
    const http = httpWith(release())
    const found = await checkLatestRelease(http, '1.0.0')
    expect(found).toEqual({
      version: '1.1.0',
      url: 'https://github.com/abulfazlgasimzada/ielts-app/releases/tag/v1.1.0'
    })
    const [url, init] = http.mock.calls[0] as Parameters<HttpLike>
    expect(url).toBe('https://api.github.com/repos/abulfazlgasimzada/ielts-app/releases/latest')
    expect(init.headers.Accept).toBe('application/vnd.github+json')
    expect(init.headers['User-Agent']).toBe('IELTS-App')
  })

  it('returns null for the same or an older version', async () => {
    expect(await checkLatestRelease(httpWith(release()), '1.1.0')).toBeNull()
    expect(await checkLatestRelease(httpWith(release()), '1.2.0')).toBeNull()
  })

  it('ignores prereleases, drafts and incomplete releases', async () => {
    expect(await checkLatestRelease(httpWith(release({ prerelease: true })), '1.0.0')).toBeNull()
    expect(await checkLatestRelease(httpWith(release({ draft: true })), '1.0.0')).toBeNull()
    expect(await checkLatestRelease(httpWith(release({ tag_name: undefined })), '1.0.0')).toBeNull()
    expect(await checkLatestRelease(httpWith(release({ html_url: undefined })), '1.0.0')).toBeNull()
    expect(await checkLatestRelease(httpWith(release({ tag_name: 'nightly' })), '1.0.0')).toBeNull()
  })

  it('returns null for a link outside github.com/abulfazlgasimzada', async () => {
    const http = httpWith(release({ html_url: 'https://evil.example/' }))
    expect(await checkLatestRelease(http, '1.0.0')).toBeNull()
    const oldName = httpWith(release({ html_url: 'https://github.com/wdest/ielts-app' }))
    expect(await checkLatestRelease(oldName, '1.0.0')).toBeNull()
  })

  it('returns null on rate limit, missing repo and network errors', async () => {
    expect(await checkLatestRelease(httpWith({}, 403), '1.0.0')).toBeNull()
    expect(await checkLatestRelease(httpWith({}, 404), '1.0.0')).toBeNull()
    const down: HttpLike = async () => {
      throw new Error('offline')
    }
    expect(await checkLatestRelease(down, '1.0.0')).toBeNull()
  })
})

describe('createUpdateChecker', () => {
  it('skips the request when checkAppUpdates is off', async () => {
    const http = httpWith(release())
    const checker = createUpdateChecker({ http, current: '1.0.0', enabled: async () => false })
    await checker.run()
    expect(http).not.toHaveBeenCalled()
    expect(checker.latest()).toBeNull()
  })

  it('reports a found release and stays quiet when the setting is off', async () => {
    const onFound = vi.fn()
    const on = createUpdateChecker({
      http: httpWith(release()),
      current: '1.0.0',
      enabled: async () => true,
      onFound
    })
    await on.run()
    expect(onFound).toHaveBeenCalledWith(expect.objectContaining({ version: '1.1.0' }))
    const off = vi.fn()
    await createUpdateChecker({
      http: httpWith(release()),
      current: '1.0.0',
      enabled: async () => false,
      onFound: off
    }).run()
    expect(off).not.toHaveBeenCalled()
  })

  it('caches the last result', async () => {
    const http = httpWith(release())
    const checker = createUpdateChecker({ http, current: '1.0.0', enabled: async () => true })
    expect(checker.latest()).toBeNull()
    await checker.run()
    expect(checker.latest()?.version).toBe('1.1.0')
  })

  it('checks a little after start, then every 24 hours, until stopped', async () => {
    vi.useFakeTimers()
    const http = httpWith(release())
    const checker = createUpdateChecker({ http, current: '1.0.0', enabled: async () => true })
    checker.start()
    expect(http).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(http).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(24 * 60 * 60 * 1000)
    expect(http).toHaveBeenCalledTimes(2)
    checker.stop()
    await vi.advanceTimersByTimeAsync(48 * 60 * 60 * 1000)
    expect(http).toHaveBeenCalledTimes(2)
  })
})
