export function formatBand(band: number): string {
  return Number.isInteger(band) ? String(band) : band.toFixed(1)
}
