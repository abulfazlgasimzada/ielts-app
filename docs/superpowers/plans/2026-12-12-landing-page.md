# Bandwise Landing Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A one-page promo site for Bandwise at bandwise.desttex.me with real app screenshots and a one-click download for the visitor's OS.

**Architecture:** Plain static site (HTML + CSS + one small JS module) in a new repo `abulfazlgasimzada/bandwise-site`, served by GitHub Pages from `main` root. Screenshots come from a new Playwright script in `ielts-app` that captures the real built app, light and dark, without overlays.

**Tech Stack:** HTML, CSS, vanilla JS (ES module), `node:test` for the download logic, Playwright (`_electron`) for screenshots, `gh` CLI for repo + Pages.

**Spec:** `docs/superpowers/specs/2026-12-12-landing-page-design.md`

## Global Constraints

- Domain `bandwise.desttex.me`; `CNAME` file holds exactly `bandwise.desttex.me`.
- Font: system stack only — `-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', system-ui, sans-serif`. No web fonts, no font CDN.
- Colours: light bg `#ffffff`, text `#1d1d1f`, secondary `#6e6e73`; dark bg `#000000`, text `#f5f5f7`, secondary `#a1a1a6`; accent `#c8102e` (light) / `#ff6b7d` (dark). Switch with `prefers-color-scheme`.
- No generated images, emoji icons, gradient blobs, stock art, icon fonts or third-party scripts. Only real app screenshots and the app icon (`ielts-app/docs/icon.png`, `build/logo/*.svg`).
- Copy is English (app is English-only). Footer must include: "Bandwise is not affiliated with IELTS, Cambridge, British Council or IDP."
- Footer links: GitHub `https://github.com/abulfazlgasimzada/ielts-app`, install help (README troubleshooting anchor), `https://desttex.me`, `https://instagram.com/desttex.me`.
- Release assets are named `Bandwise-<version>-mac.dmg` and `Bandwise-<version>-windows-setup.exe` (see `electron-builder.yml`); fallback URL `https://github.com/abulfazlgasimzada/ielts-app/releases/latest`.
- Code must look hand-written: short plain comments only where needed.
- Never read files in the `ielts-content` repo; screenshots use `ielts-app/sample-content` only.

## Review Focus

- GitHub API unreachable or rate-limited (403) → buttons still work and point to the releases page.
- Release has no asset for the visitor's OS (e.g. Linux, phone) → show both platform links, primary button goes to the releases page.
- Visitor on Apple Silicon/Intel Mac or Windows ARM → still matched to the single mac / windows asset.
- Page with JS disabled → download buttons are real links to the releases page.
- Dark mode → every screenshot shown has a dark variant via `<picture>` + `prefers-color-scheme`.

---

### Task 1: Clean screenshots of the real app

**Files:**
- Create: `ielts-app/scripts/take-site-shots.mts`
- Modify: `ielts-app/package.json` (script `"site-shots": "tsx scripts/take-site-shots.mts"`)

**Interfaces:**
- Produces: PNGs in the folder given as the first CLI arg, named `<name>-light.png` and `<name>-dark.png` for names: `home`, `library`, `exam` (reading exam screen with a highlight), `reading`, `listening`, `writing`, `results`, `history`, `writing-feedback`.

- [ ] **Step 1:** Write the script, reusing the launch, sample-content import (`dialog.showOpenDialog` stub), fake Gemini and navigation patterns from `scripts/take-screenshots.mts`, but with no `annotate` calls. Run the whole flow twice, once per `page.emulateMedia({ colorScheme })`, with exam contrast set to `match-app` and window size 1440×900.
- [ ] **Step 2:** Run `npm run build && npm run site-shots -- /tmp/bw-shots`. Expected: 18 PNGs, none containing rings/arrows/badges (open 2–3 to check).
- [ ] **Step 3:** Commit `scripts/take-site-shots.mts` and `package.json` in `ielts-app`.

### Task 2: Download logic

**Files:**
- Create: `bandwise-site/download.js`, `bandwise-site/download.test.js`, `bandwise-site/package.json` (`"type": "module"`, `"test": "node --test"`)

**Interfaces:**
- Produces: `detectOS(userAgent: string, platform?: string): 'mac' | 'windows' | 'other'`; `pickAsset(assets: {name: string, browser_download_url: string}[], os): string | null` (matches `-mac.dmg` / `-windows-setup.exe`, ignores `.blockmap`); `setupDownloads(): Promise<void>` — fetches `https://api.github.com/repos/abulfazlgasimzada/ielts-app/releases/latest`, sets `href` and label of `#download-primary` ("Download for Mac" / "Download for Windows" / "Download") and `#download-mac`, `#download-windows`, and fills `#version` with the tag. Any failure leaves the HTML fallback links untouched.

- [ ] **Step 1: Write failing tests** in `download.test.js`: Mac UA → `'mac'`; Windows UA → `'windows'`; Linux and iPhone UA → `'other'`; `pickAsset` with the v1.0.3 asset list (`Bandwise-1.0.3-mac.dmg`, `.dmg.blockmap`, `Bandwise-1.0.3-windows-setup.exe`, `.exe.blockmap`, `latest.yml`, `latest-mac.yml`) returns the `.dmg` URL for mac, `.exe` URL for windows, `null` for other and for an empty list.
- [ ] **Step 2:** `npm test` → FAIL (module missing).
- [ ] **Step 3:** Implement the three exports; `setupDownloads` runs on `DOMContentLoaded` only when `document` exists.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** `git init`, commit.

### Task 3: The page

**Files:**
- Create: `bandwise-site/index.html`, `bandwise-site/styles.css`, `bandwise-site/CNAME`, `bandwise-site/favicon.png`, `bandwise-site/images/*` (from Task 1, converted to WebP at ≤1600px wide, plus PNG app icon), `bandwise-site/README.md` (one paragraph + how to refresh shots), `bandwise-site/.nojekyll`

**Interfaces:**
- Consumes: `download.js` (`<script type="module" src="download.js">`), element ids from Task 2, images from Task 1.

- [ ] **Step 1:** Write `index.html` with sections in this order: hero (icon, "Bandwise", "Free IELTS practice.", one-line subtitle, `#download-primary` + small `#download-mac` / `#download-windows` links + `#version`, `exam` screenshot) → Reading → Listening → Writing → "Feels like the real exam" (timer, highlight, real exam mode) → "Feedback on your writing" (own Gemini key) → "See your progress" (results, history) → "Free and open source" (tests download inside the app) → footer. Every image is a `<picture>` with a dark `<source media="(prefers-color-scheme: dark)">`, `alt` text, `loading="lazy"` except the hero, explicit `width`/`height`. Meta: title, description, Open Graph image (hero light shot), favicon.
- [ ] **Step 2:** Write `styles.css`: centred column max 980px for text, images up to 1200px with 18px radius and a soft shadow; headline sizes `clamp(40px, 7vw, 80px)` hero / `clamp(32px, 5vw, 56px)` sections; generous vertical spacing (≥120px between sections); pill-shaped accent button; mobile down to 360px wide.
- [ ] **Step 3:** Serve locally (`npx serve .` or `python3 -m http.server`) and capture the page with Playwright at 1440px and 390px, light and dark. Expected: no horizontal scroll, all images load, primary button shows the right OS label.
- [ ] **Step 4:** Commit.

### Task 4: Publish

- [ ] **Step 1:** `gh repo create abulfazlgasimzada/bandwise-site --public --source . --push`.
- [ ] **Step 2:** Enable Pages from `main` root with custom domain: `gh api -X POST repos/abulfazlgasimzada/bandwise-site/pages -f 'source[branch]=main' -f 'source[path]=/'`, then `gh api -X PUT repos/abulfazlgasimzada/bandwise-site/pages -f cname=bandwise.desttex.me`.
- [ ] **Step 3:** After the owner's DNS record resolves (`dig +short bandwise.desttex.me` shows `abulfazlgasimzada.github.io.`), enable HTTPS: `gh api -X PUT repos/abulfazlgasimzada/bandwise-site/pages -F https_enforced=true`. Expected: `curl -sI https://bandwise.desttex.me` → `200`.
- [ ] **Step 4:** Add the site link to the `ielts-app` README (button image style as the other links) and commit; ask the owner before pushing `ielts-app`.
