# Phase 5 — Launch polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix the three problems the owner found in 1.0.1: the macOS app does not open, there is no premium opening screen, and on Windows the default Electron menu bar sits above the app.

**Spec:** `docs/superpowers/specs/2026-12-11-ielts-local-app-design.md` (§2 design quality, §5 unsigned builds). Phase 1–4 Global Constraints still apply.

## Task 1: macOS app does not open

Likely cause (check first, in this order):
1. **Unsigned arm64 code.** On Apple Silicon a binary with no signature at all is killed at launch, and a downloaded unsigned app shows "Bandwise is damaged and can't be opened". The CI build skips signing because there is no certificate. Fix: ad-hoc sign the whole bundle (`codesign --force --deep --sign -`) in an electron-builder `afterSign` hook (or `mac.identity: "-"` if electron-builder 26 supports it), and set `hardenedRuntime: false` for the ad-hoc build.
2. **Quarantine flag.** Even ad-hoc signed, Gatekeeper blocks a downloaded app until the user allows it. README steps: right-click → Open → Open; if macOS says "damaged", run `xattr -cr /Applications/Bandwise.app` once in Terminal (show the exact command with a Copy-friendly code block).
3. **Size difference** (CI dmg 237 MB vs local 117 MB): check `npx asar list` of both builds for files that should not ship (node_modules dev deps, `dist/`, `test-results/`, `sample-content`), fix `files` in `electron-builder.yml`.

Verify: download the dmg from the draft release on this Mac (so it gets the quarantine flag), install, follow the README steps, the app opens and lists tests after Import folder. Add `codesign --verify --deep --strict` and `spctl -a -vv` output to the task report.

## Task 2: Premium opening screen

- A launch screen shown while the app loads: the Bandwise icon (dial) on the app background; the red arc sweeps to its position and the needle settles with a spring (transform/opacity only, 60/120 fps), then the wordmark "Bandwise" and tagline fade in; total under 1.2 s, then a crossfade into Home.
- Show it from the first frame: the main window starts hidden (`show: false`) with `backgroundColor` set to the app background, and is shown on `ready-to-show`, so there is no white flash. The splash is a renderer component that stays until the first data load (tests list, settings) finishes or 1.2 s passes, whichever is later, max 3 s.
- `prefers-reduced-motion`: no sweep, a 200 ms fade only. Dark mode supported.
- With an exam in progress the flow stays the same: splash first, then Home with the usual "continue" banner.
- Test: renderer test that the splash unmounts after loading and respects reduced motion; e2e still green (they may need to wait for the splash to go).

## Task 3: Windows menu bar and title bar

- Remove the default Electron menu on Windows and Linux (`Menu.setApplicationMenu(null)` or `autoHideMenuBar` plus a minimal menu), so "File Edit View Window Help" no longer shows above the app.
- Keep a proper macOS app menu (Bandwise: About, Settings… ⌘,, Hide, Quit; Edit: Undo, Redo, Cut, Copy, Paste, Select All — needed for copy/paste shortcuts in the essay editor; View: Reload only in dev; Window).
- Windows title bar: use `titleBarStyle: 'hidden'` with `titleBarOverlay` (colour from the app background, symbol colour from text, height matching the sidebar top) so the window looks native and the sidebar reaches the top; make the top area draggable (`-webkit-app-region: drag`) except buttons and inputs. Check the exam screens: their top bar must not sit under the window controls (add right padding equal to the overlay width on Windows).
- Keyboard shortcuts in the essay editor (Ctrl+C/V/X/Z) must still work on Windows without the menu (check; Electron handles them natively in text fields).
- Verify on Windows: the owner installs the build from the draft release and checks; we also add an e2e check that `Menu.getApplicationMenu()` is null on win32 (skipped on other platforms).

## Release

Bump to 1.0.2, tag, let the workflow build, the owner tests the macOS dmg and the Windows exe from the draft release before pressing Publish.
