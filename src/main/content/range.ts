export type ByteRange = { start: number; end: number }

// Parses a single-range HTTP Range header. null means "send the whole file".
export function parseRange(header: string | null, size: number): ByteRange | 'invalid' | null {
  if (header === null) return null
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!match || (match[1] === '' && match[2] === '')) return 'invalid'
  const [, from, to] = match
  if (from === '') {
    const length = Number(to)
    if (length === 0 || size === 0) return 'invalid'
    return { start: Math.max(size - length, 0), end: size - 1 }
  }
  const start = Number(from)
  const end = to === '' ? size - 1 : Math.min(Number(to), size - 1)
  if (start >= size || end < start) return 'invalid'
  return { start, end }
}
