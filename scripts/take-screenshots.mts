// Refreshes the screenshots in docs/screenshots from a real run of the built app.
// Every guide screenshot gets an overlay (ring, arrow, step number) drawn on top of the page
// right before the capture and removed again afterwards.
// Usage: npm run build && npm run screenshots
import { _electron as electron } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { FAKE_KEY, startFakeGemini } from '../e2e/fakeGemini'
import { startFakeRelease } from '../e2e/fakeRelease'

// SHOTS_DIR, SHOTS_PLAIN=1 (no overlays) and SHOTS_SCHEME=dark are used by take-site-shots.mts
const outDir = process.env.SHOTS_DIR ?? 'docs/screenshots'
const plain = process.env.SHOTS_PLAIN === '1'
mkdirSync(outDir, { recursive: true })
const sampleContent = resolve('sample-content')
const data = mkdtempSync(join(tmpdir(), 'ielts-shots-'))
mkdirSync(data, { recursive: true })

// Writing feedback is shown against a local stand-in for Gemini, so no real key is needed.
// The plain-keys flag skips the OS keychain (see src/main/gemini/plainBox.ts).
const gemini = await startFakeGemini()
const appEnv = {
  ...process.env,
  IELTS_DATA_DIR: data,
  IELTS_GEMINI_URL: gemini.url,
  IELTS_E2E_PLAIN_KEYS: '1'
}

const app = await electron.launch({
  args: ['.', '--autoplay-policy=no-user-gesture-required'],
  env: appEnv
})
const page = await app.firstWindow()
const scheme = process.env.SHOTS_SCHEME
if (scheme === 'light' || scheme === 'dark') await page.emulateMedia({ colorScheme: scheme })
await page.waitForLoadState('domcontentloaded')
await page.getByTestId('splash').waitFor()
await page.waitForTimeout(1050)
await page.screenshot({ path: join(outDir, 'splash.png') })
await page.waitForSelector('html[data-splash="done"]', { state: 'attached' })
await page.waitForTimeout(300)

type Rect = { x: number; y: number; width: number; height: number }
type Side = 'up' | 'down' | 'left' | 'right'
// `fit` rings only the text of a block element instead of its full width.
type Mark = {
  target: Locator | Rect
  step: number
  label?: string
  side?: Side
  len?: number
  fit?: boolean
}

// Draws a ring around each target, an arrow pointing at it and a numbered badge at the tail.
async function annotate(p: Page, marks: Mark[]): Promise<void> {
  const items: {
    x: number
    y: number
    w: number
    h: number
    step: number
    label: string
    side?: Side
    len: number
  }[] = []
  for (const m of marks) {
    let box: Rect | null
    if ('x' in m.target) box = m.target
    else if (m.fit)
      box = await m.target.first().evaluate((el) => {
        const r = document.createRange()
        r.selectNodeContents(el)
        const b = r.getBoundingClientRect()
        return { x: b.x, y: b.y, width: b.width, height: b.height }
      })
    else box = await m.target.first().boundingBox()
    if (!box) throw new Error(`annotate: target for step ${m.step} is not visible`)
    items.push({
      x: box.x,
      y: box.y,
      w: box.width,
      h: box.height,
      step: m.step,
      label: m.label ?? '',
      side: m.side,
      len: m.len ?? 64
    })
  }
  await p.evaluate((list) => {
    const COLOR = '#e8590c'
    const root = document.createElement('div')
    root.id = '__annotations'
    root.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none'
    const vw = window.innerWidth
    const vh = window.innerHeight
    for (const it of list) {
      const pad = 5
      const ring = document.createElement('div')
      ring.style.cssText =
        `position:absolute;left:${it.x - pad}px;top:${it.y - pad}px;width:${it.w + pad * 2}px;` +
        `height:${it.h + pad * 2}px;border:3px solid ${COLOR};border-radius:10px;box-sizing:border-box;` +
        'box-shadow:0 0 0 2px rgba(255,255,255,.9),0 0 14px rgba(232,89,12,.55)'
      root.appendChild(ring)

      // pick the side with room for the arrow: below, above, right, left
      const cx = it.x + it.w / 2
      const cy = it.y + it.h / 2
      const gap = pad + 6
      const ARROW = it.len
      const options = [
        { name: 'down', dx: 0, dy: 1, ok: it.y + it.h + gap + ARROW + 30 < vh },
        { name: 'up', dx: 0, dy: -1, ok: it.y - gap - ARROW - 30 > 0 },
        { name: 'right', dx: 1, dy: 0, ok: it.x + it.w + gap + ARROW + 30 < vw },
        { name: 'left', dx: -1, dy: 0, ok: it.x - gap - ARROW - 30 > 0 }
      ]
      // `side` names where the arrow tail sits relative to the target
      const side =
        options.find((o) => o.name === it.side) ?? options.find((o) => o.ok) ?? options[0]
      const tipX = cx + side.dx * (it.w / 2 + gap)
      const tipY = cy + side.dy * (it.h / 2 + gap)
      const tailX = tipX + side.dx * ARROW
      const tailY = tipY + side.dy * ARROW

      const svgNs = 'http://www.w3.org/2000/svg'
      const svg = document.createElementNS(svgNs, 'svg')
      svg.setAttribute('width', String(vw))
      svg.setAttribute('height', String(vh))
      svg.style.cssText = 'position:absolute;left:0;top:0'
      const angle = Math.atan2(tipY - tailY, tipX - tailX)
      const head = 13
      const bx = tipX - Math.cos(angle) * head
      const by = tipY - Math.sin(angle) * head
      const line = document.createElementNS(svgNs, 'line')
      for (const [k, v] of Object.entries({
        x1: tailX,
        y1: tailY,
        x2: bx,
        y2: by,
        stroke: COLOR,
        'stroke-width': 5,
        'stroke-linecap': 'round'
      }))
        line.setAttribute(k, String(v))
      const tri = document.createElementNS(svgNs, 'polygon')
      const nx = -Math.sin(angle) * 9
      const ny = Math.cos(angle) * 9
      tri.setAttribute('points', `${tipX},${tipY} ${bx + nx},${by + ny} ${bx - nx},${by - ny}`)
      tri.setAttribute('fill', COLOR)
      svg.append(line, tri)
      root.appendChild(svg)

      const badge = document.createElement('div')
      badge.textContent = String(it.step)
      badge.style.cssText =
        `position:absolute;left:${tailX - 17}px;top:${tailY - 17}px;width:34px;height:34px;border-radius:50%;` +
        `background:${COLOR};color:#fff;font:700 18px/34px system-ui,sans-serif;text-align:center;` +
        'box-shadow:0 0 0 3px #fff,0 2px 8px rgba(0,0,0,.35)'
      root.appendChild(badge)

      if (it.label) {
        const tag = document.createElement('div')
        tag.textContent = it.label
        const toLeft = side.dx < 0 || tailX + 24 + it.label.length * 8 + 30 > vw
        tag.style.cssText =
          `position:absolute;top:${tailY - 14}px;padding:4px 10px;border-radius:14px;background:#fff;` +
          `color:#222;border:2px solid ${COLOR};font:600 14px/20px system-ui,sans-serif;white-space:nowrap;` +
          (toLeft ? `right:${vw - tailX + 24}px` : `left:${tailX + 24}px`)
        root.appendChild(tag)
      }
    }
    document.body.appendChild(root)
  }, items)
}

async function clearAnnotations(p: Page): Promise<void> {
  await p.evaluate(() => document.getElementById('__annotations')?.remove())
}

async function shot(name: string, marks: Mark[] = []): Promise<void> {
  // keep the pointer out of the way so no row looks hovered
  await page.mouse.move(1270, 4)
  await page.waitForTimeout(700)
  if (marks.length && !plain) await annotate(page, marks)
  const file = join(outDir, `${name}.png`)
  await page.screenshot({ path: file })
  if (marks.length && !plain) await clearAnnotations(page)
  if (process.platform === 'darwin') execFileSync('sips', ['-Z', '1280', file], { stdio: 'ignore' })
  console.log('saved', file)
}

async function go(hash: string): Promise<void> {
  await page.evaluate((h) => (location.hash = h), hash)
  await page.waitForTimeout(500)
}

const btn = (name: string | RegExp, exact = false): Locator =>
  page.getByRole('button', { name, exact })
const radio = (name: string): Locator => page.getByRole('radio', { name })

// Opens the sample test, picks a section and mode, and goes through to the exam screen.
async function startTest(
  section: 'Reading' | 'Listening' | 'Writing',
  exam: boolean
): Promise<void> {
  await go('#/tests/sample-academic-1')
  await radio(section).click()
  await radio(exam ? 'Real exam' : 'Practice').click()
  await btn('Start', true).click()
  const discard = btn('Discard and start')
  if (await discard.isVisible().catch(() => false)) await discard.click()
}

// --- Home and 1. Add tests -------------------------------------------------------------------
await shot('home', undefined)
await go('#/library')
await shot('library-empty', [
  { target: btn('Check for updates'), step: 1 },
  { target: btn('Import folder'), step: 2 }
])

await app.evaluate(({ dialog }, folder) => {
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })
}, sampleContent)
await btn('Import folder').click()
await page.locator('a[href="#/tests/sample-academic-1"]').waitFor()
await shot('library', [
  { target: page.locator('a[href="#/tests/sample-academic-1"]'), step: 3, label: 'Open the test' }
])

// --- 2. Reading practice -----------------------------------------------------------------------
await go('#/tests/sample-academic-1')
await radio('Reading').click()
await radio('Practice').click()
const closeToast = btn('Close')
if (await closeToast.isVisible().catch(() => false)) await closeToast.click()
await shot('detail', [
  { target: radio('Reading'), step: 1, side: 'left' },
  { target: radio('Practice'), step: 2, side: 'left' },
  { target: btn('Start', true), step: 3 }
])
await btn('Start', true).click()
await shot('ready', [{ target: btn('Start test'), step: 4, label: 'Begin the test' }])
await btn('Start test').click()
await page.waitForTimeout(600)

const q1 = page.getByRole('textbox', { name: 'Question 1', exact: true })
await q1.fill('iron baskets')
await page.getByRole('textbox', { name: 'Question 2', exact: true }).fill('coal')
await shot('exam', [
  { target: q1, step: 5, label: 'Type your answer' },
  { target: btn(/^Question 3/), step: 6, label: 'Jump to a question' },
  { target: btn('Check answers'), step: 7, label: 'Check this part' }
])
await btn('Check answers').click()
await shot('practice-checked', [
  {
    target: page.getByRole('img', { name: /Correct|Incorrect/ }),
    step: 8,
    label: 'Right or wrong'
  },
  { target: btn('Finish'), step: 9, label: 'Finish the attempt' }
])

// --- Highlights and notes ----------------------------------------------------------------------
const para = page
  .locator('p')
  .filter({ hasText: /\w{6,}/ })
  .first()
await para.scrollIntoViewIfNeeded()
await para.dblclick({ position: { x: 430, y: 10 } })
await page.waitForTimeout(400)
const selected = await page.evaluate(() => {
  const r = window.getSelection()?.getRangeAt(0).getBoundingClientRect()
  return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null
})
if (!selected) throw new Error('nothing selected')
const menu = page.getByRole('toolbar', { name: 'Selection' })
await shot('highlight-menu', [
  { target: selected, step: 1, side: 'up', len: 40 },
  { target: menu.getByRole('button', { name: 'Highlight' }), step: 2 },
  { target: menu.getByRole('button', { name: 'Notes' }), step: 3 }
])
await menu.getByRole('button', { name: 'Notes' }).click()
const noteBox = page.getByRole('textbox', { name: 'Note text' })
await noteBox.fill('Main idea of the first paragraph')
await page.evaluate(() =>
  document.querySelectorAll('*').forEach((el) => {
    if (el.scrollLeft > 0) el.scrollLeft = 0
  })
)
await shot('note', [{ target: noteBox, step: 4, label: 'Write the note' }])
await page.keyboard.press('Escape')
await page.mouse.click(5, 5)

// --- Results -----------------------------------------------------------------------------------
await btn('Finish').click()
await page.waitForTimeout(500)
const confirm = page.getByRole('dialog')
if (await confirm.isVisible().catch(() => false)) {
  const buttons = confirm.getByRole('button')
  await buttons.last().click()
}
await page.waitForTimeout(1000)
await shot('results', [
  { target: page.getByText(/^Band ·/), step: 1, label: 'Your band estimate', side: 'down' },
  {
    target: page.getByText('Score by passage'),
    step: 2,
    label: 'Score for each part',
    side: 'right',
    fit: true
  },
  {
    target: page.getByText('Mistakes only'),
    step: 3,
    label: 'Show only mistakes',
    side: 'left',
    fit: true
  },
  { target: page.getByText('Explanation').first(), step: 4, side: 'right', len: 36 }
])

// --- Reading exam -----------------------------------------------------------------------------
await startTest('Reading', true)
await btn('Start test').click()
await page.waitForTimeout(600)
await page.getByRole('textbox', { name: 'Question 1', exact: true }).fill('iron baskets')
await page.getByRole('checkbox', { name: 'Review' }).check()
await shot('exam-real', [
  { target: page.getByTestId('exam-timer'), step: 1, label: 'Time left', side: 'right' },
  {
    target: page.getByRole('checkbox', { name: 'Review' }),
    step: 2,
    label: 'Mark for review',
    side: 'up',
    len: 50
  },
  {
    target: page.getByRole('button', { name: 'Submit' }),
    step: 3,
    label: 'Submit when done',
    side: 'up',
    len: 110
  }
])
await page.getByRole('button', { name: 'Submit' }).click()
await shot('exam-submit', [
  {
    target: page.getByRole('dialog').getByRole('button', { name: 'Submit' }),
    step: 4,
    label: 'Confirm to hand in',
    side: 'down',
    len: 50
  }
])
await page.keyboard.press('Escape')

// --- Listening exam ----------------------------------------------------------------------------
await startTest('Listening', true)
await btn('Start test').click()
const soundSlider = page
  .getByRole('heading', { name: 'Put on your headphones' })
  .locator('..')
  .getByRole('slider')
await shot('listening-soundcheck', [
  { target: btn('Play sound'), step: 1, label: 'Play the test sound', side: 'left' },
  { target: soundSlider, step: 2, label: 'Set the volume', side: 'right' },
  { target: btn('Continue'), step: 3, label: 'Start the audio', side: 'left' }
])
await btn('Play sound').click()
await btn('Continue').click()
await page.getByText('Part 1 audio is playing').waitFor()
await page.waitForTimeout(1500)
await shot('listening-exam', [
  { target: page.getByText('Part 1 audio is playing'), step: 1, label: 'The audio plays once' },
  { target: page.getByRole('slider', { name: 'Volume' }), step: 2, label: 'Change the volume' }
])

// --- Listening practice ------------------------------------------------------------------------
await startTest('Listening', false)
await btn('Start test').click()
await btn('Play').click()
await page.waitForTimeout(1500)
await page.getByRole('textbox', { name: 'Question 1', exact: true }).fill('Whitlock')
await shot('listening-player', [
  {
    target: page.getByRole('group', { name: 'Audio player' }),
    step: 1,
    label: 'Play, pause, seek'
  },
  { target: btn('Check answers'), step: 2, label: 'Check this part' }
])
await btn('Check answers').click()
const transcript = page.getByText('Transcript', { exact: true }).first()
await transcript.scrollIntoViewIfNeeded()
await shot('listening-transcript', [
  { target: transcript, step: 3, label: 'Read the transcript', side: 'right', fit: true }
])
await btn('Finish').click()
await page.waitForTimeout(500)
const listeningConfirm = page.getByRole('dialog')
if (await listeningConfirm.isVisible().catch(() => false)) {
  await listeningConfirm.getByRole('button').last().click()
}
await page.waitForTimeout(800)

// --- Gemini key ---------------------------------------------------------------------------------
await go('#/settings')
// the one-time explanation is remembered in the profile, show it again on every run
await page.evaluate(() => localStorage.removeItem('gemini-explained'))
await page.reload()
await page.waitForTimeout(800)
const keyField = page.getByLabel('Gemini API key')
await keyField.fill(FAKE_KEY)
await page
  .getByRole('heading', { name: 'Writing feedback (Gemini)' })
  .evaluate((el) => el.scrollIntoView({ block: 'start' }))
await shot('gemini-key', [
  { target: keyField, step: 1, label: 'Paste your key here', side: 'down', len: 50 },
  { target: btn('Save key'), step: 2, label: 'Then save it', side: 'down', len: 50 }
])
await btn('Save key').click()
await shot('gemini-explain', [
  {
    target: page.getByRole('dialog').getByRole('button', { name: 'Save key' }),
    step: 3,
    side: 'left',
    len: 50
  }
])
await page.getByRole('dialog').getByRole('button', { name: 'Save key' }).click()
await page.getByText('Key saved').waitFor()
await shot('gemini-saved', [
  {
    target: page.getByText('Key saved'),
    step: 4,
    label: 'The key is stored',
    side: 'right',
    fit: true
  },
  {
    target: page.getByLabel('Model'),
    step: 5,
    label: 'Pick a model (optional)',
    side: 'down',
    len: 50
  },
  { target: btn('Remove key'), step: 6, label: 'Delete the key', side: 'right', len: 40 }
])

// --- Writing ----------------------------------------------------------------------------------
await startTest('Writing', false)
await btn('Start test').click()
await page.waitForTimeout(600)
const task1 =
  'The bar chart compares the number of visitors to three museums in the town of Marlowe Bay between 2015 and 2025. ' +
  'Overall, all three venues were busier at the end of the period, but the Science Hall grew far faster than the Harbour Museum and the Mill Gallery. ' +
  'In 2015 the Harbour Museum was the most popular, with 42,000 visitors, compared with 28,000 for the Mill Gallery and only 15,000 for the Science Hall. ' +
  'Numbers fell at every venue in 2021, but they recovered quickly, and by 2025 the Science Hall had reached 49,000, just below the Harbour Museum at 52,000.'
const task2 =
  'Some people think that governments should spend public money on libraries, museums and parks rather than on sports stadiums. ' +
  'I largely agree with this view, because these places serve far more people than a stadium does. ' +
  'Libraries and parks are free for everyone to use every day, whereas a stadium is busy only on match days. ' +
  'However, sport matters too, so a small share of the budget could still support local pitches and clubs.'
await page.getByRole('textbox', { name: 'Your answer for Task 1' }).fill(task1)
await shot('writing-editor', [
  {
    target: page.getByRole('img', { name: /./ }).first(),
    step: 1,
    label: 'Read the task and the chart',
    side: 'right',
    len: 50
  },
  {
    target: page.getByRole('textbox', { name: 'Your answer for Task 1' }),
    step: 2,
    label: 'Write your answer here',
    side: 'down',
    len: 60
  },
  { target: page.getByText(/^Words: /), step: 3, label: 'Words so far', side: 'up', len: 50 },
  { target: btn('Part 2'), step: 4, label: 'Switch to Task 2', side: 'right', len: 50 }
])
await btn('Part 2').click()
await page.getByRole('textbox', { name: 'Your answer for Task 2' }).fill(task2)
await btn('Finish').click()
await page.waitForTimeout(500)
const finishDialog = page.getByRole('dialog')
if (await finishDialog.isVisible().catch(() => false)) {
  await finishDialog.getByRole('button').last().click()
}
await btn('Grade with Gemini').first().waitFor()
await shot('writing-results', [
  {
    target: btn('Grade with Gemini').first(),
    step: 1,
    label: 'Ask Gemini to grade it',
    side: 'right',
    len: 50
  }
])
await btn('Grade with Gemini').first().click()
await page
  .getByText(/^Task band/)
  .first()
  .waitFor()
await btn('Grade with Gemini').first().click()
await page.getByText(/^Writing band/).waitFor()
const criteriaList = page.locator('ul').filter({ hasText: 'Coherence and cohesion' }).first()
await criteriaList.evaluate((el) => el.scrollIntoView({ block: 'start' }))
const taskBandLabel = page.getByText(/^Task band/).first()
await shot('writing-graded', [
  {
    target: criteriaList,
    step: 2,
    label: 'Band and comment for each criterion',
    side: 'down',
    len: 40
  },
  { target: taskBandLabel, step: 3, label: 'Band for this task', side: 'right', fit: true }
])
await page.evaluate(() => document.querySelector('main')?.scrollTo(0, 0))
await shot('writing-band', [
  {
    target: page.getByText(/^Writing band/),
    step: 4,
    label: 'Your Writing band',
    side: 'right',
    fit: true
  }
])

// --- Full exam ----------------------------------------------------------------------------------
const attemptsDir = join(data, 'attempts')
type AnyAttempt = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

function readAttempts(): { file: string; attempt: AnyAttempt }[] {
  return readdirSync(attemptsDir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => {
      const file = join(attemptsDir, name)
      return { file, attempt: JSON.parse(readFileSync(file, 'utf8')) as AnyAttempt }
    })
}

// Copies of the real finished attempts become the older history, so the chart has progress to show.
// Taken before the full exam below, which adds its own attempts.
const templates = readAttempts()
  .map((entry) => entry.attempt)
  .filter((a) => a.result && !a.fullExamId)
const template = (section: string): AnyAttempt => {
  const found = templates.find((a) => a.section === section)
  if (!found) throw new Error(`no finished ${section} attempt to copy`)
  return found
}

await go('#/tests/sample-academic-1')
await radio('Reading').click()
await shot('full-exam-card', [
  {
    target: page.getByRole('heading', { name: 'Full exam' }),
    step: 1,
    label: 'Needs a full test',
    side: 'right',
    fit: true
  },
  {
    target: btn('Start full exam'),
    step: 2,
    label: 'Start all three sections',
    side: 'right',
    len: 50
  }
])
await btn('Start full exam').click()

// Listening, handed in early with a few answers
await btn('Start test').click()
await btn('Play sound').click()
await btn('Continue').click()
const listeningAnswers: [number, string][] = [
  [1, 'Whitlock'],
  [2, 'Hartly'],
  [3, 'Thursday'],
  [4, '6.30'],
  [5, '58'],
  [6, 'apron']
]
for (const [n, text] of listeningAnswers) {
  await page.getByRole('textbox', { name: `Question ${n}`, exact: true }).fill(text)
}
await btn('Submit').click()
await page.getByRole('dialog').getByRole('button', { name: 'Submit' }).click()
await page.getByRole('heading', { name: 'Listening is finished.' }).waitFor()
await shot('full-next-section', [
  {
    target: page.getByRole('heading', { name: 'Listening is finished.' }),
    step: 1,
    label: 'No result yet',
    side: 'right',
    fit: true
  },
  {
    target: page.getByText(/^Next: Reading/),
    step: 2,
    label: 'What comes next',
    side: 'right',
    fit: true
  },
  { target: btn('Start Reading'), step: 3, label: 'Begin the next section', side: 'left' }
])

// Leaving between sections keeps the full exam on Home
await go('#/')
await btn('Continue full exam').waitFor()
await shot('full-continue', [
  { target: btn('Continue full exam'), step: 1, label: 'Pick up where you stopped', side: 'left' },
  { target: btn('Discard full exam'), step: 2, label: 'Or throw it away', side: 'left' }
])
await btn('Continue full exam').click()
await btn('Start Reading').click()
await btn('Start test').click()
await page.getByRole('textbox', { name: 'Question 1', exact: true }).fill('iron baskets')
await page.getByRole('textbox', { name: 'Question 2', exact: true }).fill('coal')
await btn('Submit').click()
await page.getByRole('dialog').getByRole('button', { name: 'Submit' }).click()
await btn('Start Writing').click()
await btn('Start test').click()
await page.getByRole('textbox', { name: 'Your answer for Task 1' }).fill(task1)
await btn('Part 2').click()
await page.getByRole('textbox', { name: 'Your answer for Task 2' }).fill(task2)
await btn('Submit').click()
await page.getByRole('dialog').getByRole('button', { name: 'Submit' }).click()
await page.getByText('Full exam results').waitFor()
await shot('full-results-ungraded', [
  {
    target: page.getByText('Grade Writing to see the overall band'),
    step: 1,
    label: 'No overall band yet',
    side: 'right',
    fit: true
  },
  {
    target: page.getByRole('link', { name: 'Grade Writing' }),
    step: 2,
    label: 'Grade the essay first',
    side: 'left'
  }
])
await page.getByRole('link', { name: 'Grade Writing' }).click()
await btn('Grade with Gemini').first().click()
await page
  .getByText(/^Task band/)
  .first()
  .waitFor()
await btn('Grade with Gemini').first().click()
await page.getByText(/^Writing band/).waitFor()

// The sample exam is answered only in part, so give its sections realistic bands and dates.
const day = 24 * 60 * 60 * 1000
const ago = (days: number): string => new Date(Date.now() - days * day).toISOString()
for (const { file, attempt } of readAttempts()) {
  if (!attempt.fullExamId) {
    // the earlier practice attempts only answered a few questions, give them believable bands too
    if (attempt.result && attempt.section === 'reading') {
      attempt.result = { raw: 28, total: 40, band: 7 }
      attempt.updatedAt = ago(2)
    }
    if (attempt.result && attempt.section === 'listening') {
      attempt.result = { raw: 30, total: 40, band: 7 }
      attempt.updatedAt = ago(3)
    }
    writeFileSync(file, JSON.stringify(attempt))
    continue
  }
  if (attempt.section === 'listening') attempt.result = { raw: 31, total: 40, band: 7 }
  if (attempt.section === 'reading') {
    attempt.result = { raw: 29, total: 40, band: 6.5 }
    // a few wrong answers, so Review mistakes has something to show
    Object.assign(attempt.session.responses, {
      '3': 'water',
      '4': 'circles',
      '5': 'wind',
      '6': 'FALSE',
      '7': 'TRUE',
      '8': 'FALSE',
      '9': 'FALSE',
      '10': 'lamp room'
    })
  }
  const offset = { listening: 0.1, reading: 0.07, writing: 0.04 }[attempt.section as string] ?? 0
  attempt.createdAt = ago(1 + offset)
  attempt.updatedAt = ago(1 + offset)
  writeFileSync(file, JSON.stringify(attempt))
}

// --- History ------------------------------------------------------------------------------------
type Older = { section: 'reading' | 'listening' | 'writing'; daysAgo: number; band: number }
const older: Older[] = [
  { section: 'reading', daysAgo: 63, band: 5 },
  { section: 'listening', daysAgo: 56, band: 5.5 },
  { section: 'writing', daysAgo: 52, band: 5.5 },
  { section: 'reading', daysAgo: 49, band: 5.5 },
  { section: 'listening', daysAgo: 42, band: 6 },
  { section: 'reading', daysAgo: 35, band: 5.5 },
  { section: 'writing', daysAgo: 30, band: 6 },
  { section: 'listening', daysAgo: 28, band: 6.5 },
  { section: 'reading', daysAgo: 21, band: 6 },
  { section: 'writing', daysAgo: 16, band: 6.5 },
  { section: 'listening', daysAgo: 14, band: 6.5 },
  { section: 'reading', daysAgo: 9, band: 6.5 },
  { section: 'listening', daysAgo: 5, band: 7 }
]
older.forEach((o, i) => {
  const copy: AnyAttempt = structuredClone(template(o.section))
  copy.id = `seed-${o.section}-${i}`
  copy.mode = 'exam'
  copy.createdAt = ago(o.daysAgo)
  copy.updatedAt = ago(o.daysAgo)
  if (o.section === 'writing') {
    for (const task of ['1', '2']) {
      for (const key of ['taskResponse', 'coherence', 'lexical', 'grammar']) {
        copy.grades[task][key].band = o.band
      }
    }
  } else {
    copy.result = { raw: Math.round(o.band * 4), total: 40, band: o.band }
  }
  writeFileSync(join(attemptsDir, `${copy.id}.json`), JSON.stringify(copy))
})

await go('#/history')
await page.getByRole('group', { name: 'Band chart' }).waitFor()
await shot('history', [
  {
    target: page.getByRole('list', { name: 'Summary' }),
    step: 1,
    label: 'Latest and best band',
    side: 'up',
    len: 40
  },
  {
    target: page.getByRole('radio', { name: 'Writing' }),
    step: 2,
    label: 'Show one section',
    side: 'right'
  },
  {
    target: page.getByRole('group', { name: 'Band chart' }),
    step: 3,
    label: 'Hover or Tab to a dot',
    side: 'down',
    len: 40
  },
  {
    target: page.getByRole('switch', { name: 'Show as table' }),
    step: 4,
    label: 'Same data as a table',
    side: 'up',
    len: 30
  }
])
await page.getByRole('switch', { name: 'Show as table' }).click()
await shot('history-table', [
  {
    target: page.getByRole('table', { name: 'Band history' }),
    step: 5,
    label: 'Every attempt, by date',
    side: 'right',
    len: 40
  }
])
await page.getByRole('switch', { name: 'Show as table' }).click()
await page
  .getByRole('heading', { name: 'Review mistakes' })
  .evaluate((el) => el.scrollIntoView({ block: 'start' }))
await shot('history-mistakes', [
  {
    target: page.getByRole('heading', { name: 'Review mistakes' }),
    step: 1,
    label: 'Your latest wrong answers',
    side: 'right',
    fit: true
  },
  {
    target: page
      .getByRole('link', { name: /^Q\d+ You:/ })
      .first()
      .getByText(/^Q\d+$/),
    step: 2,
    label: 'Open that attempt',
    side: 'down',
    len: 40
  }
])
await page.evaluate(() => document.querySelector('main')?.scrollTo(0, 0))
await page
  .getByRole('heading', { name: 'Finished attempts' })
  .evaluate((el) => el.scrollIntoView({ block: 'start' }))
await shot('history-list', [
  {
    target: page.getByRole('link', { name: /^Full exam ·/ }),
    step: 1,
    label: 'A full exam is one row',
    side: 'right',
    len: 40
  }
])
await page.getByRole('link', { name: /^Full exam ·/ }).click()
await page.getByText('Estimated overall (without Speaking)').waitFor()
await shot('full-results', [
  {
    target: page.getByText('Estimated overall (without Speaking)'),
    step: 1,
    label: 'Overall band',
    side: 'right',
    fit: true
  },
  {
    target: page.getByRole('list').filter({ hasText: 'Detailed results' }),
    step: 2,
    label: 'One row per section',
    side: 'down',
    len: 50
  },
  {
    target: page.getByRole('link', { name: /Detailed results/ }).first(),
    step: 3,
    label: 'Open the details',
    side: 'up',
    len: 28
  }
])

// --- Settings and the update notice -------------------------------------------------------------
await app.close()
// The release check normally asks GitHub; this stand-in answers with a newer version.
// IELTS_RELEASES_URL is only read by an app that is not packaged.
const release = await startFakeRelease('1.1.0')
const app2 = await electron.launch({
  args: ['.'],
  env: { ...appEnv, IELTS_RELEASES_URL: release.url }
})
const page2 = await app2.firstWindow()
await page2.waitForLoadState('domcontentloaded')
await page2.waitForSelector('html[data-splash="done"]', { state: 'attached' })
// the first check runs a few seconds after start
await page2.waitForTimeout(7000)
await page2.reload()
await page2.getByText('Version 1.1.0 is available.').waitFor()
await page2.waitForTimeout(800)
async function shotOn(p: Page, name: string, marks: Mark[]): Promise<void> {
  const file = join(outDir, `${name}.png`)
  await annotate(p, marks)
  await p.screenshot({ path: file })
  await clearAnnotations(p)
  if (process.platform === 'darwin') execFileSync('sips', ['-Z', '1280', file], { stdio: 'ignore' })
  console.log('saved', file)
}
await shotOn(page2, 'update-banner', [
  {
    target: page2.getByText('Version 1.1.0 is available.'),
    step: 1,
    label: 'A newer version is out',
    side: 'down',
    len: 50,
    fit: true
  },
  {
    target: page2.getByRole('button', { name: 'Download' }),
    step: 2,
    label: 'Opens the download page',
    side: 'down',
    len: 90
  },
  {
    target: page2.getByRole('button', { name: 'Dismiss' }),
    step: 3,
    side: 'down',
    len: 36
  }
])
await page2.evaluate(() => (location.hash = '#/settings'))
await page2.waitForTimeout(800)
await shotOn(page2, 'settings', [
  {
    target: page2.getByRole('radio', { name: 'Extra large' }),
    step: 1,
    label: 'Text size',
    side: 'right'
  },
  {
    target: page2.getByRole('radio', { name: 'Yellow on black' }),
    step: 2,
    label: 'Exam colours',
    side: 'right'
  },
  {
    target: page2.getByRole('textbox').first(),
    step: 3,
    label: 'Where tests are downloaded from',
    side: 'down',
    len: 40
  }
])
const updateCheck = page2.getByRole('checkbox', { name: 'Tell me when a new version is out' })
const updateLabel = page2.getByText('Tell me when a new version is out')
await updateCheck.evaluate((el) => el.scrollIntoView({ block: 'center' }))
await page2.waitForTimeout(500)
await shotOn(page2, 'settings-updates', [
  {
    target: updateLabel,
    step: 1,
    label: 'Untick to stop the check',
    side: 'right',
    len: 50,
    fit: true
  }
])
await app2.close()
await release.close()
await gemini.close()
