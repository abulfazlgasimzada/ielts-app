import type { InstalledTest } from '../../../shared/content/installed'

export type Book = { name: string; tests: InstalledTest[] }

export const OTHER_BOOK = 'Other'

// "Bandwise 20 – Test 3" belongs to the book "Bandwise 20" as test 3.
const BOOK_TITLE = /^(.+?)\s*[-–—]\s*Test\s+(\d+)\s*$/i

function parse(title: string): { book: string; number: number } | null {
  const m = BOOK_TITLE.exec(title.trim())
  return m ? { book: m[1].trim(), number: Number(m[2]) } : null
}

function trailingNumber(name: string): number {
  const m = /(\d+)\s*$/.exec(name)
  return m ? Number(m[1]) : -1
}

export function testLabel(title: string): string {
  const parsed = parse(title)
  return parsed ? `Test ${parsed.number}` : title
}

// Newest book first (Bandwise 21 before Bandwise 20), tests in order, untitled ones last.
export function groupByBook(tests: InstalledTest[]): Book[] {
  const books = new Map<string, InstalledTest[]>()
  for (const test of tests) {
    const name = parse(test.title)?.book ?? OTHER_BOOK
    books.set(name, [...(books.get(name) ?? []), test])
  }
  const order = (title: string): number => parse(title)?.number ?? Number.MAX_SAFE_INTEGER
  return [...books.entries()]
    .map(([name, list]) => ({
      name,
      tests: [...list].sort((a, b) => order(a.title) - order(b.title))
    }))
    .sort((a, b) => {
      if (a.name === OTHER_BOOK) return 1
      if (b.name === OTHER_BOOK) return -1
      const diff = trailingNumber(b.name) - trailingNumber(a.name)
      return diff !== 0 ? diff : a.name.localeCompare(b.name)
    })
}
