import { describe, expect, it } from 'vitest'
import { rawToBand } from '../../../src/shared/scoring/bands'

const tables = {
  'reading-academic': [
    [40, 9],
    [39, 9],
    [38, 8.5],
    [35, 8],
    [33, 7.5],
    [30, 7],
    [27, 6.5],
    [23, 6],
    [19, 5.5],
    [15, 5],
    [13, 4.5],
    [10, 4],
    [8, 3.5],
    [6, 3],
    [4, 2.5],
    [3, 2],
    [1, 1],
    [0, 0]
  ],
  'reading-general': [
    [40, 9],
    [39, 8.5],
    [37, 8],
    [36, 7.5],
    [34, 7],
    [32, 6.5],
    [30, 6],
    [27, 5.5],
    [23, 5],
    [19, 4.5],
    [15, 4],
    [12, 3.5],
    [9, 3],
    [6, 2.5],
    [4, 2],
    [1, 1],
    [0, 0]
  ],
  listening: [
    [39, 9],
    [37, 8.5],
    [35, 8],
    [32, 7.5],
    [30, 7],
    [26, 6.5],
    [23, 6],
    [18, 5.5],
    [16, 5],
    [13, 4.5],
    [10, 4],
    [8, 3.5],
    [6, 3],
    [4, 2.5],
    [3, 2],
    [1, 1],
    [0, 0]
  ]
} as const

describe('rawToBand', () => {
  for (const [table, thresholds] of Object.entries(tables)) {
    describe(table, () => {
      thresholds.forEach(([minRaw, band], i) => {
        it(`${minRaw} -> ${band}`, () => {
          expect(rawToBand(minRaw, table as keyof typeof tables)).toBe(band)
        })
        const next = thresholds[i + 1]
        if (next && minRaw - 1 > next[0]) {
          it(`${minRaw - 1} stays at the lower band`, () => {
            expect(rawToBand(minRaw - 1, table as keyof typeof tables)).toBe(
              thresholds.find(([min]) => min <= minRaw - 1)![1]
            )
          })
        }
      })
    })
  }

  it('just below a threshold drops a band', () => {
    expect(rawToBand(22, 'reading-academic')).toBe(5.5)
    expect(rawToBand(26, 'listening')).toBe(6.5)
    expect(rawToBand(25, 'listening')).toBe(6)
    expect(rawToBand(38, 'reading-general')).toBe(8)
  })
})
