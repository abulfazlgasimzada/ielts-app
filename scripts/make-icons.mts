// Dev only: renders build/logo/*.svg into build/icon.png, icon.icns, icon.ico and resources/icon.png.
// Run with: npm run icons (needs macOS `iconutil` for the .icns)
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'

const root = resolve(import.meta.dirname, '..')
const full = readFileSync(resolve(root, 'build/logo/icon-full.svg'), 'utf8')
const small = readFileSync(resolve(root, 'build/logo/icon-small.svg'), 'utf8')

const browser = await chromium.launch()
const page = await browser.newPage()

// The small artwork is drawn for 16 and 32 px, everything bigger uses the full one.
async function render(size: number): Promise<Buffer> {
  const svg = (size <= 32 ? small : full).replace('<svg ', `<svg width="${size}" height="${size}" `)
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<body style="margin:0;background:transparent">${svg}</body>`)
  return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } })
}

const cache = new Map<number, Buffer>()
async function png(size: number): Promise<Buffer> {
  let buffer = cache.get(size)
  if (!buffer) {
    buffer = await render(size)
    cache.set(size, buffer)
  }
  return buffer
}

// build/icon.png and resources/icon.png
writeFileSync(resolve(root, 'build/icon.png'), await png(1024))
writeFileSync(resolve(root, 'resources/icon.png'), await png(512))

// build/icon.icns through iconutil
const iconset = resolve(root, 'build/icon.iconset')
rmSync(iconset, { recursive: true, force: true })
mkdirSync(iconset)
const entries: [string, number][] = [
  ['icon_16x16.png', 16],
  ['icon_16x16@2x.png', 32],
  ['icon_32x32.png', 32],
  ['icon_32x32@2x.png', 64],
  ['icon_128x128.png', 128],
  ['icon_128x128@2x.png', 256],
  ['icon_256x256.png', 256],
  ['icon_256x256@2x.png', 512],
  ['icon_512x512.png', 512],
  ['icon_512x512@2x.png', 1024]
]
for (const [name, size] of entries) writeFileSync(resolve(iconset, name), await png(size))
execFileSync('iconutil', ['-c', 'icns', iconset, '-o', resolve(root, 'build/icon.icns')])
rmSync(iconset, { recursive: true, force: true })

// build/icon.ico: an ICO container holding PNG images (supported since Windows Vista)
const icoSizes = [16, 24, 32, 48, 64, 128, 256]
const images = await Promise.all(icoSizes.map((size) => png(size)))
const header = Buffer.alloc(6)
header.writeUInt16LE(1, 2) // type: icon
header.writeUInt16LE(icoSizes.length, 4)
const directory = Buffer.alloc(16 * icoSizes.length)
let offset = header.length + directory.length
icoSizes.forEach((size, i) => {
  const at = i * 16
  directory.writeUInt8(size === 256 ? 0 : size, at) // width, 0 means 256
  directory.writeUInt8(size === 256 ? 0 : size, at + 1)
  directory.writeUInt16LE(1, at + 4) // colour planes
  directory.writeUInt16LE(32, at + 6) // bits per pixel
  directory.writeUInt32LE(images[i].length, at + 8)
  directory.writeUInt32LE(offset, at + 12)
  offset += images[i].length
})
writeFileSync(resolve(root, 'build/icon.ico'), Buffer.concat([header, directory, ...images]))

await browser.close()
console.log('wrote build/icon.png, build/icon.icns, build/icon.ico, resources/icon.png')
