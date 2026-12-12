# Phase 4 — History, Full Exam, Packaging Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish the app for its first release: a History screen with band charts and a mistakes review, the full real exam (Listening → Reading → Writing with results only at the end), a "new version available" notice, and macOS/Windows installers built by GitHub Actions.

**Architecture:** No new stores. A full exam is three ordinary attempts that share a `fullExamId`; its stage and results are derived from those attempts by pure functions in `src/shared/fullExam.ts`. History is derived from `AttemptSummary[]` by `src/shared/history.ts` and drawn with a small hand-written SVG chart. The update notice is a main-process check of the GitHub Releases API with the injected `HttpLike`. Packaging uses the existing electron-builder config, pointed at GitHub Releases, and two workflows.

**Tech Stack:** unchanged. No new runtime dependencies (the update notice does not use electron-updater; see Global Constraints).

**Spec:** `docs/superpowers/specs/2026-12-11-ielts-local-app-design.md` (§2 History, Real exam; §5 unsigned builds; §8 App update, Build/CI; §9 timers and scoring; §10 item 4).

## Global Constraints

- Everything in the Phase 1–3 Global Constraints still applies (security, human-looking code, commit trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, English UI strings in `strings.ts`, exam screens 1:1 and without decorative motion, Apple-style motion on app screens).
- Full exam is offered only when the test passes `isListeningExamEligible`, `isReadingExamEligible` and `isWritingExamEligible`. Order is fixed: Listening → Reading → Writing. No break between sections; a "Next section" screen sits between them. Section results are hidden until Writing is submitted.
- Overall band (shown only on the full exam result): mean of the Listening, Reading and Writing bands, rounded with `Math.round(x * 2) / 2`, labelled "Estimated overall (without Speaking)". If Writing is not graded, show the three section rows and "Grade Writing to see the overall band" instead of a number.
- App update: one check at startup and then every 24 h, `GET https://api.github.com/repos/abulfazlgasimzada/ielts-app/releases/latest` with `Accept: application/vnd.github+json`, 10 s timeout. A newer `tag_name` (semver, leading `v` optional) than `app.getVersion()` shows a banner with a "Download" button that opens the release `html_url` (must start with `https://github.com/abulfazlgasimzada/`). Any failure is silent. Setting `checkAppUpdates` (default true). This replaces the spec's Windows electron-updater for the first release: unsigned Windows auto-install triggers SmartScreen anyway, and it avoids a new runtime dependency. Recorded as a deviation.
- Packaging: macOS universal `.dmg`, Windows x64 NSIS `.exe`, both unsigned, published to GitHub Releases by `electron-builder --publish always` when a `v*` tag is pushed. Linux targets are removed from the config (not a supported platform).
- Charts follow the app tokens: Reading, Listening and Writing each get one fixed series colour defined once in `tokens.css` (`--series-reading`, `--series-listening`, `--series-writing`, light and dark), direct labels at the line ends, y-axis 0–9 with gridlines at whole bands, an accessible data table behind a "Show as table" toggle, and a tooltip on hover/focus.

## Review Focus

1. **App closed between full-exam sections or mid-section.** Relaunch offers "Continue full exam" and resumes the right section (mid-section through the normal paused overlay, between sections on the "Next section" screen); no section can be skipped or repeated. (Task 1 stage tests, Task 6 e2e.)
2. **Full exam with a section submitted early or timed out.** The next section still starts from the "Next section" screen and the timer of the finished section never carries over. (Task 3 tests.)
3. **History with odd data:** no finished attempts, one attempt, practice attempts without a band, many attempts on one day, a deleted test. The chart and list render without errors and show helpful empty states. (Task 2 tests.)
4. **Update check offline, rate-limited (403/429), or with a malformed release** (no `tag_name`, prerelease, `html_url` outside `github.com/abulfazlgasimzada/`). Nothing is shown and nothing throws. (Task 4 tests.)
5. **Unsigned installer first launch.** README gives exact, numbered steps for macOS "unidentified developer" and Windows SmartScreen; the workflow artifacts have the names the README links to. (Task 5.)

---

### Task 1: History and full-exam rules (shared)

**Files:** Create `src/shared/history.ts`, `src/shared/fullExam.ts`. Modify `src/shared/attempts.ts`. Tests: `tests/shared/history.test.ts`, `tests/shared/fullExam.test.ts`.

**Interfaces — Produces:**
- `attemptSchema.fullExamId?: string` (`/^[A-Za-z0-9-]{1,64}$/`), carried in `AttemptSummary`.
- `history.ts`:
  - `attemptBand(a: AttemptSummary): number | null` — writing uses `writingBand(grades['1'], grades['2'])`, others `result.band`.
  - `bandSeries(list: AttemptSummary[]): Record<Section, { date: string; band: number; attemptId: string }[]>` — finished attempts with a band, oldest first.
  - `sectionStats(list): Record<Section, { attempts: number; latest: number | null; best: number | null }>`.
- `fullExam.ts`:
  - `type FullExamStage = 'listening' | 'reading' | 'writing' | 'done'`.
  - `fullExamAttempts(list: AttemptSummary[], fullExamId: string): Partial<Record<Section, AttemptSummary>>`.
  - `fullExamStage(attempts: Partial<Record<Section, AttemptSummary>>): { stage: FullExamStage; inProgress: AttemptSummary | null }` — the first section without a submitted attempt; `inProgress` is its unfinished attempt if one exists.
  - `pendingFullExams(list): string[]` — ids whose stage is not `done`.
  - `overallBand(l: number | null, r: number | null, w: number | null): number | null` per Global Constraints.

- [ ] **Step 1: Failing tests:** `bandSeries` skips practice attempts with `band: null` and orders by date; writing band from grades 6 and 7 → 6.5 in the series; `fullExamStage` gives `listening` for none, `reading` after a submitted listening, `reading` with `inProgress` set when the reading attempt is unfinished, `done` after writing; `overallBand(7, 6.5, 6)` → 6.5 (19.5 / 3 = 6.5); `overallBand(7, 7.5, 7)` → 7 (7.17 → 7); `overallBand(7, 7, null)` → null; an attempt without `fullExamId` still parses.
- [ ] **Step 2:** Implement. Run `npx vitest run tests/shared` → PASS.
- [ ] **Step 3:** Commit `add history and full exam rules`.

### Task 2: History screen and band chart

**Files:** Create `src/renderer/screens/History/History.tsx`, `History.module.css`, `src/renderer/components/BandChart.tsx`, `BandChart.module.css`. Modify `src/renderer/App.tsx` (route `history`; `results` list route redirects to `history`), the sidebar nav, `screens/Home/Home.tsx` ("See all" → `/history`), `styles/tokens.css` (series colours), `strings.ts`. Delete `ResultsList.tsx` after moving its row rendering into History. Test: `tests/renderer/history.test.tsx` (update `results.test.tsx` for the removed list).

**Interfaces — Consumes:** Task 1 `bandSeries`, `sectionStats`, `attemptBand`.
**Behaviour:**
- Header stats per section: attempts, latest band, best band.
- `BandChart({ series, sections })`: SVG with responsive width, y 0–9, x by date, one line + dots per section, direct labels, keyboard-focusable dots with a tooltip ("Reading · 12 Dec · Band 6.5"), "Show as table" toggle. A section with one point shows only the dot.
- Segmented filter: All / Reading / Listening / Writing; filters both the chart and the list.
- List of finished attempts (newest first): test title, section, mode, date, band or "Not graded"/"Practice", link to results. Full-exam attempts grouped under one row "Full exam · <title>" linking to the full exam result (Task 3 route).
- "Review mistakes" card: the 20 most recent wrong answers from finished Reading/Listening attempts (question number, your answer, correct answer, test title), each linking to its results page. Needs `api.attempts.get` for the last 10 finished attempts; skip any whose test is no longer installed.
- Empty states: "No results yet. Finish a test to see your progress here."

- [ ] **Step 1: Failing tests:** empty state; three sections render three lines; filter "Listening" hides others; one-point series renders a dot and no path; table toggle shows rows with bands; mistakes list shows a wrong answer and skips a missing test; full-exam attempts collapse into one row.
- [ ] **Step 2:** Implement. Run `npx vitest run`, typecheck, lint → PASS.
- [ ] **Step 3:** Commit `add history screen with band chart`.

### Task 3: Full real exam flow

**Files:** Create `src/renderer/screens/FullExam/NextSection.tsx`, `src/renderer/screens/FullExam/FullResults.tsx` (+ css). Modify `src/renderer/App.tsx` (routes `full/:fullExamId` outside the shell and `full/:fullExamId/results` inside), `screens/TestDetail/TestDetail.tsx`, `src/renderer/exam/ExamScreen.tsx` (after a full-exam attempt is saved as submitted, navigate to `/full/:fullExamId` instead of `/results/:id`), `screens/Home/Home.tsx`, `strings.ts`. Test: `tests/renderer/fullExam.test.tsx`.

**Interfaces — Consumes:** Task 1 `fullExamAttempts`, `fullExamStage`, `pendingFullExams`, `overallBand`; existing `createSession`.
**Behaviour:**
- TestDetail: when all three eligibility checks pass, a "Full exam" card above the section tabs: "Listening, Reading and Writing in one sitting · about 2 h 45 min". Start creates the Listening exam attempt with a new `fullExamId` and opens it.
- `NextSection` (exam-style screen, no motion): "Listening is finished." / "Next: Reading · 60 minutes · 40 questions" / "Start Reading". It creates the next attempt (same `fullExamId`) unless one is already in progress, then opens it. When the stage is `done` it redirects to the full results.
- Exit stays available inside each section; leaving just keeps the full exam pending.
- `FullResults`: one row per section with its band (Writing: band, or "Grade Writing" button linking to the Writing results), the overall band per Global Constraints, links to each section's detailed results.
- Home: a banner "Continue full exam · <title> · next: Reading" for each pending full exam (newest first), going to the in-progress attempt or to `NextSection`.
- Section results pages reached during a pending full exam redirect to `/full/:id` (results only at the end).

- [ ] **Step 1: Failing tests:** TestDetail shows the Full exam card only for fully eligible tests; submitting the Listening attempt navigates to `/full/:id`; NextSection creates the Reading attempt with the same `fullExamId` and a 60-minute limit; a second visit does not create a duplicate; `/results/:readingId` redirects while the full exam is pending; FullResults shows "Grade Writing to see the overall band" when ungraded and "Estimated overall (without Speaking) 6.5" for 7/6.5/6; Home shows the continue banner.
- [ ] **Step 2:** Implement. Run the full suite, typecheck, lint → PASS.
- [ ] **Step 3:** Commit `add the full real exam`.

### Task 4: New version notice

**Files:** Create `src/main/appUpdate.ts`. Modify `src/main/ipc.ts`, `src/main/index.ts`, `src/preload/index.ts`, `src/shared/ipc.ts`, `src/shared/settings.ts`, `src/main/settings/store.ts`, `src/renderer/screens/Home/Home.tsx`, `src/renderer/screens/Settings/Settings.tsx`, `strings.ts`. Tests: `tests/main/appUpdate.test.ts`, extend `tests/renderer/components.test.tsx` or a new `tests/renderer/updateBanner.test.tsx`.

**Interfaces — Consumes:** `HttpLike` from `src/main/gemini/client.ts` (move it to `src/main/http.ts` if that keeps imports clean).
**Produces:**
- `compareVersions(a: string, b: string): number` (semver `x.y.z`, optional leading `v`, prerelease suffix sorts lower).
- `checkLatestRelease(http: HttpLike, current: string): Promise<{ version: string; url: string } | null>` — null for not newer, prerelease or draft, missing fields, URL outside `https://github.com/abulfazlgasimzada/`, any HTTP or network error.
- IPC `app.latestRelease(): Promise<{ version: string; url: string } | null>` — cached result of the last check; main checks at startup (if `checkAppUpdates`) and every 24 h.
- `Settings.checkAppUpdates: boolean` (default true) with a toggle in Settings ("Tell me when a new version is out").
- Home banner (dismissible for that version, remembered in localStorage): "Version 1.1.0 is available." + "Download" → `api.app.openExternal(url)`.

- [ ] **Step 1: Failing tests:** `compareVersions('v1.2.0','1.10.0') < 0`, `('1.0.0','1.0.0-beta.1') > 0`; newer release → result; same version → null; prerelease → null; 403 → null; fetch rejects → null; `html_url` `https://evil.example/` → null; check skipped when `checkAppUpdates` is false; banner shows and hides after dismiss.
- [ ] **Step 2:** Implement. Run the full suite, typecheck, lint → PASS.
- [ ] **Step 3:** Commit `tell users when a new version is out`.

### Task 5: Installers and CI

**Files:** Modify `electron-builder.yml`, `package.json` (scripts), `README.md` (Install section). Create `.github/workflows/ci.yml`, `.github/workflows/release.yml`.

- `electron-builder.yml`: `productName: IELTS App`; `publish: { provider: github, owner: abulfazlgasimzada, repo: ielts-app, releaseType: release }`; mac `target: [{ target: dmg, arch: [universal] }]`, `artifactName: IELTS-App-${version}-mac.${ext}`; win `target: [{ target: nsis, arch: [x64] }]`, `artifactName: IELTS-App-${version}-windows-setup.${ext}`, NSIS `oneClick: false`, `allowToChangeInstallationDirectory: true`; remove the linux block and the camera/microphone usage strings (the app uses neither); keep `notarize: false`. Make sure `sample-content` is not packaged unless it is meant to ship (it is: ship it as `extraResources` only if the app already reads it from resources — check `src/main` and keep current behaviour).
- `package.json`: `build:mac` and `build:win` run `npm run build` first (typecheck included).
- `ci.yml`: on push and pull_request to `main`: ubuntu job `npm ci`, `npm run typecheck`, `npm run lint`, `npx vitest run`; macos job `npm ci`, `npm run build`, `npx playwright install chromium`, `npm run test:e2e`.
- `release.yml`: on push of tags `v*`: matrix `macos-latest` (`npm run build:mac -- --publish always`) and `windows-latest` (`npm run build:win -- --publish always`), `GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}`, `permissions: contents: write`.
- README Install: download buttons point to `https://github.com/abulfazlgasimzada/ielts-app/releases/latest`; numbered first-launch steps: macOS (open the .dmg, drag to Applications, right-click → Open → Open; or System Settings → Privacy & Security → "Open Anyway") and Windows (SmartScreen: "More info" → "Run anyway"); a "Release a new version" note for the owner: bump `version` in package.json, commit, `git tag v1.0.0`, `git push --tags`.
- Verify locally: `npm run build:mac` produces `dist/IELTS-App-<version>-mac.dmg`; open the built app once and confirm it starts and lists the sample test. Use `actionlint` if available, otherwise check the YAML by eye.

- [ ] **Step 1:** Make the config and workflow changes. **Step 2:** Run `npm run build:mac` and launch the built app. **Step 3:** Commit `build installers and run ci on github`.

### Task 6: End-to-end tests, guides and release prep

**Files:** Create `e2e/fullExam.spec.ts`, `e2e/history.spec.ts`. Modify `scripts/take-screenshots.mts`, `docs/guide.md`, `README.md`, `package.json` (`version` to `1.0.0`).

- E2E:
  - Full exam: start from TestDetail, submit Listening early (confirm dialog), land on NextSection, close and relaunch, Home shows "Continue full exam", continue to Reading, submit, Writing: type, submit, FullResults shows three rows and "Grade Writing…". Use the fake Gemini server from `e2e/fakeGemini.ts` to grade and see the overall band.
  - History: after two finished attempts the chart shows points and the table toggle lists them; a review-mistakes row links to the results.
- Guides with annotated screenshots (existing `annotate` helper): History (filter, chart, table toggle, mistakes), Full exam (Full exam card, Next section screen, full results), the update banner, and Settings update toggle. README: feature list (History, Full exam), roadmap all phases done, Install section from Task 5 kept, layout rules kept (contents, `---`, buttons, Author, Azerbaijani intro).
- Full check: typecheck, unit, lint, build, e2e 3 consecutive green runs, `npm run screenshots`. Commit `add history and full exam e2e tests and guides`, then `release 1.0.0` for the version bump alone.
