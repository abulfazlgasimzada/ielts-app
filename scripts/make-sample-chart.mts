// Dev only: renders the sample Writing Task 1 chart (SVG) to a PNG with Playwright's Chromium.
// Run with: npm run sample-chart
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'

const dir = resolve(import.meta.dirname, '../sample-content/tests/sample-academic-1/images')
const svg = readFileSync(resolve(dir, 'writing-task1.svg'), 'utf8')

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 2 })
await page.setContent(`<body style="margin:0">${svg}</body>`)
const png = await page.locator('svg').screenshot()
writeFileSync(resolve(dir, 'writing-task1.png'), png)
await browser.close()
console.log(`wrote writing-task1.png (${png.length} bytes)`)
