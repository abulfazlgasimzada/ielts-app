export function normalizeAnswer(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.+$/, '')
    .trim()
    .replace(/(\d) %/g, '$1%')
}

/** Each `(...)` group is optional; the result holds every combination. */
export function expandAlternatives(alt: string): string[] {
  const parts = alt.split(/(\([^)]*\))/)
  const combos = parts.reduce<string[]>(
    (acc, part) => {
      const match = /^\(([^)]*)\)$/.exec(part)
      if (!match) return acc.map((text) => text + part)
      return acc.flatMap((text) => [text + match[1], text])
    },
    ['']
  )
  return [...new Set(combos.map((text) => text.replace(/\s+/g, ' ').trim()))]
}

const numberToken = /^\d[\d,.:/]*%?$/

export function countWords(s: string): { words: number; numbers: number } {
  const tokens = normalizeAnswer(s).split(' ').filter(Boolean)
  const numbers = tokens.filter((token) => numberToken.test(token)).length
  return { words: tokens.length - numbers, numbers }
}
