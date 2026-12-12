# README polish and install troubleshooting

Branch: `readme-polish` (from main after v1.0.2).

Goal: a clean, premium-looking README with light motion, no Azerbaijani section,
and an install section that solves every common problem on macOS and Windows.

GitHub strips CSS and JS from READMEs, so motion comes only from animated SVG
(CSS keyframes inside the SVG file, loaded with `<img>`) and short GIFs.
Respect `prefers-reduced-motion` inside each animated SVG.

## Task 1 — remove the Azerbaijani section

- Delete `## Azərbaycanca` and its entry in Contents. Renumber Contents.
- Update the working-style memory (README no longer keeps an Azerbaijani intro).

## Task 2 — animated hero and buttons

- `docs/readme/hero.svg`: wide banner (about 1200×360) with the dial logo, the
  name, the tagline, a soft moving gradient and the dial needle sweeping once
  then settling. Light and dark variants (`hero-dark.svg`) via
  `<picture><source media="(prefers-color-scheme: dark)">`.
- Rework `docs/buttons/*.svg`: same size and colours, add a slow shine sweep
  (every ~6 s, subtle). Add `docs/buttons/troubleshooting.svg`.
- Section dividers: thin gradient line SVG (`docs/readme/divider.svg`) instead
  of plain `---` where it looks better.

## Task 3 — feature grid

- Replace the long "What it is" bullet list with a 2×4 HTML table of small
  cards: icon (simple line SVG in `docs/readme/icons/`), title, one line.
  Keep the exam screenshot under it.

## Task 4 — short demo GIF

- Record a 10–15 s flow with Playwright video (home → open test → highlight →
  check answers → results) and convert with ffmpeg (palette pass, 960 px wide,
  under 5 MB) to `docs/readme/demo.gif`. Add a script
  `scripts/record-demo.mts` and `npm run demo`.

## Task 5 — install troubleshooting

Each problem is a `<details>` block: the exact message the user sees as the
summary, then numbered steps. Where the step is a system dialog, add an
annotated illustration (SVG mock of the dialog with the orange ring, arrow and
step number, same style as the app screenshots) in `docs/readme/install/`.
Mark them as illustrations; they are not real screenshots.

macOS (universal build, Apple Silicon and Intel):
1. "Apple could not verify Bandwise…" → Done → System Settings → Privacy &
   Security → Open Anyway → password. (illustration)
2. "Open Anyway" button missing → open the app once first; the button shows
   for about an hour after that try.
3. "Bandwise is damaged and can't be opened" → `xattr -cr /Applications/Bandwise.app`. (illustration of Terminal)
4. App opened straight from the dmg / Downloads, settings lost or update
   fails → drag to Applications, eject the dmg.
5. Replacing an older version: "item already exists" / "in use" → quit
   Bandwise (Cmd+Q), then replace.
6. Older macOS not supported → state the minimum version Electron 44 needs.
7. No sound in Listening → system output device, volume, the app's sound check.

Windows (64-bit, Windows 10 and 11):
1. Browser blocks the download (Edge "isn't commonly downloaded", Chrome
   "uncommon file") → … → Keep → Keep anyway. (illustration)
2. SmartScreen "Windows protected your PC" → More info → Run anyway. (illustration)
3. No "Run anyway" button → right-click the file → Properties → Unblock →
   OK; on school/work PCs the admin has blocked it.
4. Antivirus removes the file (false positive) → Windows Security →
   Protection history → Allow; download again.
5. Setup says Bandwise is running → close it (tray / Task Manager).
6. 32-bit or ARM Windows, Windows 7/8 → not supported.
7. Uninstall → Settings → Apps → Bandwise → Uninstall.

Both: tests don't download (no internet, firewall, proxy) → retry, offline
content already downloaded still works.

Add a "Troubleshooting" entry in Contents and link the new button to it.
Move the same text to `docs/guide.md` if the guide has an install part.

## Task 6 — review

- Check README on GitHub (push the branch, look at it in light and dark
  mode) before merging. Ask before pushing.
