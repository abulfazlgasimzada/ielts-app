import { describe, expect, it } from 'vitest'
import { groupByBook, testLabel } from '../../src/renderer/screens/Library/books'
import type { InstalledTest } from '../../src/shared/content/installed'

const make = (id: string, title: string): InstalledTest => ({
  id,
  title,
  kind: 'academic',
  version: 1,
  sections: ['reading'],
  valid: true,
  errors: [],
  examEligible: false
})

describe('groupByBook', () => {
  it('puts the newest book first and its tests in order', () => {
    const books = groupByBook([
      make('a', 'Bandwise 20 – Test 2'),
      make('b', 'Bandwise 21 – Test 1'),
      make('c', 'Bandwise 20 - Test 1'),
      make('d', 'My own mock'),
      make('e', 'Bandwise 18 — Test 10'),
      make('f', 'Bandwise 18 – Test 9')
    ])
    expect(books.map((b) => b.name)).toEqual(['Bandwise 21', 'Bandwise 20', 'Bandwise 18', 'Other'])
    expect(books[1].tests.map((t) => t.id)).toEqual(['c', 'a'])
    expect(books[2].tests.map((t) => t.id)).toEqual(['f', 'e'])
  })

  it('shortens a book title to its test number', () => {
    expect(testLabel('Bandwise 20 – Test 3')).toBe('Test 3')
    expect(testLabel('My own mock')).toBe('My own mock')
  })
})
