type BandTable = 'listening' | 'reading-academic' | 'reading-general'

// [minimum raw score, band], highest first
const thresholds: Record<BandTable, [number, number][]> = {
  'reading-academic': [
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
}

export function rawToBand(raw: number, table: BandTable): number {
  const row = thresholds[table].find(([minRaw]) => raw >= minRaw)
  return row ? row[1] : 0
}
