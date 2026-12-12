import type { HttpLike } from './http'

export type LatestRelease = { version: string; url: string }

const RELEASE_URL = 'https://api.github.com/repos/abulfazlgasimzada/ielts-app/releases/latest'
const ALLOWED_PREFIX = 'https://github.com/abulfazlgasimzada/'
const TIMEOUT_MS = 10_000
const FIRST_CHECK_DELAY_MS = 5_000
const CHECK_EVERY_MS = 24 * 60 * 60 * 1000

const VERSION = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/

function parse(version: string): { nums: number[]; pre: string | null } | null {
  const m = VERSION.exec(version.trim())
  if (!m) return null
  return { nums: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] ?? null }
}

function comparePre(a: string, b: string): number {
  const left = a.split('.')
  const right = b.split('.')
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    if (left[i] === undefined) return -1
    if (right[i] === undefined) return 1
    const x = /^\d+$/.test(left[i]) ? Number(left[i]) : null
    const y = /^\d+$/.test(right[i]) ? Number(right[i]) : null
    if (x !== null && y !== null) {
      if (x !== y) return x < y ? -1 : 1
    } else if (x !== null) {
      return -1
    } else if (y !== null) {
      return 1
    } else if (left[i] !== right[i]) {
      return left[i] < right[i] ? -1 : 1
    }
  }
  return 0
}

// negative when a is older than b; text that is not a version counts as 0.0.0
export function compareVersions(a: string, b: string): number {
  const left = parse(a) ?? { nums: [0, 0, 0], pre: null }
  const right = parse(b) ?? { nums: [0, 0, 0], pre: null }
  for (let i = 0; i < 3; i++) {
    if (left.nums[i] !== right.nums[i]) return left.nums[i] < right.nums[i] ? -1 : 1
  }
  if (left.pre === right.pre) return 0
  if (left.pre === null) return 1
  if (right.pre === null) return -1
  return comparePre(left.pre, right.pre)
}

export async function checkLatestRelease(
  http: HttpLike,
  current: string,
  url: string = RELEASE_URL
): Promise<LatestRelease | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await http(url, {
      method: 'GET',
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'IELTS-App' },
      signal: controller.signal
    })
    // a private repo answers 404 and a busy API 403/429; none of that is worth a message
    if (!res.ok) return null
    const body = (await res.json()) as Record<string, unknown> | null
    if (typeof body !== 'object' || body === null) return null
    const { tag_name: tag, html_url: pageUrl, prerelease, draft } = body
    if (typeof tag !== 'string' || typeof pageUrl !== 'string') return null
    if (prerelease === true || draft === true) return null
    const parsed = parse(tag)
    if (!parsed || parsed.pre !== null) return null
    if (!pageUrl.startsWith(ALLOWED_PREFIX)) return null
    if (compareVersions(tag, current) <= 0) return null
    return { version: tag.trim().replace(/^v/, ''), url: pageUrl }
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export type UpdateChecker = {
  latest(): LatestRelease | null
  run(): Promise<void>
  start(): void
  stop(): void
}

export function createUpdateChecker(deps: {
  http: HttpLike
  current: string
  enabled: () => Promise<boolean>
  url?: string
  onFound?: (release: LatestRelease) => void
}): UpdateChecker {
  let cached: LatestRelease | null = null
  let first: NodeJS.Timeout | undefined
  let every: NodeJS.Timeout | undefined

  async function run(): Promise<void> {
    try {
      cached = (await deps.enabled())
        ? await checkLatestRelease(deps.http, deps.current, deps.url)
        : null
    } catch {
      cached = null
    }
    if (cached) deps.onFound?.(cached)
  }

  function start(): void {
    stop()
    // unref so a pending timer never keeps the app process alive
    first = setTimeout(() => void run(), FIRST_CHECK_DELAY_MS)
    first.unref()
    every = setInterval(() => void run(), CHECK_EVERY_MS)
    every.unref()
  }

  function stop(): void {
    clearTimeout(first)
    clearInterval(every)
  }

  return { latest: () => cached, run, start, stop }
}
