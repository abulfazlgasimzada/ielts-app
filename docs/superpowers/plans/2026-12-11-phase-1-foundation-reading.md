# Phase 1 — Foundation + Reading Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A cross-platform Electron app in which a student installs Reading tests from a content repo (or a local folder) and takes them in Practice mode or a strict single-section Exam mode, inside an interface that mirrors computer-delivered IELTS, with results and band scores.

**Architecture:** Pure, framework-free logic (content schema, answer checking, band tables, exam session reducer, annotations) lives in `src/shared` and is unit-tested with Vitest. The Electron main process owns all disk and network access (settings, attempts, content store, updater, `ielts-content://` protocol) and exposes a typed API through a sandboxed preload. The React renderer is UI only.

**Tech Stack:** Electron (latest stable), electron-vite, React 19, TypeScript (strict), react-router-dom (HashRouter), `motion` (Framer Motion), zod v4, CSS Modules + CSS variables, Vitest, @testing-library/react + jsdom, Playwright (`_electron`).

**Spec:** `docs/superpowers/specs/2026-12-11-ielts-local-app-design.md` (Phase 1 = §10 item 1). Read it before starting.

## Global Constraints

- Platforms: macOS (Apple Silicon + Intel) and Windows 10/11. No platform-specific code paths except where Electron requires them.
- Security: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`; navigation and `window.open` blocked; CSP in `index.html`. Content from tests is never rendered as HTML (`dangerouslySetInnerHTML` is banned repo-wide).
- No network access except the content manifest URL and its files (Gemini comes in Phase 3).
- Content and app code are separate: the app repo ships only `sample-content/` with original tests. No third-party copyrighted material in this repo.
- The default content manifest URL lives in exactly one place: `src/shared/config.ts` → `DEFAULT_CONTENT_MANIFEST_URL = 'https://raw.githubusercontent.com/OWNER/ielts-content/main/manifest.json'` (placeholder; the owner fills in `OWNER`).
- Exam screens are in English (as in the real test). The app shell (home, library, settings, results chrome) is in Azerbaijani; all shell strings live in `src/renderer/strings.ts`.
- Branding: no IELTS / British Council / IDP / Cambridge logos. Disclaimer text (exact) in Settings → About and README: "Bu layihənin IELTS, British Council, IDP və ya Cambridge ilə heç bir əlaqəsi yoxdur."
- Motion: animate only `transform` and `opacity` (or motion's `layout` FLIP). Wrap the app in `<MotionConfig reducedMotion="user">`. Exam screens use no decorative motion (instant state changes; only the shell-to-exam transition animates).
- Real exam Reading time limit: `3_600_000` ms. Practice default timer: `20 * 60_000` ms per passage, optional.
- Minimum window size: 1024×700; default 1280×800.
- Every persisted JSON file is written atomically (write temp file + rename). A corrupt file is skipped and logged, never crashes the app.
- **Code must read like a careful human wrote it** (open-source project, owner's request):
  - Comments in English, plain and short, only where the *why* is not obvious from the code. No comments that restate the code, no section-banner comments (`// ===== Helpers =====`), no emoji, no "This function…" / "Note:" openers, no JSDoc on every function (only on exported APIs where the types don't say enough).
  - Natural, specific names (`remainingMs`, `installEntries`), not generic ones (`data`, `result2`, `handleData`, `processItem`).
  - No defensive boilerplate: no try/catch that only logs and rethrows, no checks the types already guarantee, no unused options "for future use", no leftover `console.log`.
  - Small files and functions, consistent style enforced by Prettier (`semi: false`, `singleQuote: true`, `printWidth: 100`) and ESLint (typescript-eslint recommended + react-hooks), added in Task 1.
  - Commit messages short and in the imperative (`add answer checking`, `fix hash check on retry`), the way a person writes them.
- README and `docs/` are in English (open-source audience); the app shell UI stays in Azerbaijani (see above).

## Review Focus

1. **App closed or crashed mid-exam** → next launch offers "Davam et"; answers, flags, highlights and remaining time are exactly as last saved; the timer did not run while closed. (Task 4 atomic-write test, Task 9 restore test, Task 15 e2e resume test.)
2. **Update fails halfway (network drop, 404, hash mismatch)** → previously installed version of that test still works, other tests in the batch still install, the user sees which one failed and why. (Task 5 tests.)
3. **Owner publishes a broken or newer-format `test.json`** → that test shows as invalid with readable errors in the library; nothing else is affected; `npm run validate-content` catches it before publishing. (Task 2 + Task 4 tests.)
4. **Typed answers that differ only in case, spacing, trailing full stop, curly quotes, or an optional word in brackets** are marked correct; answers longer than the word limit are wrong. (Task 3 tests.)
5. **Overlapping or adjacent highlights, and selections that span two paragraphs** → no crash; overlapping highlights merge; cross-paragraph selections are split per block. (Task 11 tests.)

---

## File Structure

```
ielts-app/
  package.json  electron.vite.config.ts  tsconfig*.json  vitest.config.ts  playwright.config.ts  .gitignore  LICENSE (MIT)  README.md
  docs/content-format.md
  scripts/validate-content.ts           # CLI: validates a content folder (manifest + tests + hashes)
  sample-content/manifest.json
  sample-content/tests/sample-academic-1/{test.json, images/*}
  src/shared/
    config.ts                           # constants (URLs, time limits)
    content/schema.ts                   # zod schemas + inferred types (Test, Passage, QuestionGroup, Manifest…)
    content/validate.ts                 # validateTest, validateManifest, helpers over a Test
    scoring/normalize.ts                # normalizeAnswer, expandAlternatives, countWords
    scoring/score.ts                    # isCorrect, expectedAnswer, scoreResponses
    scoring/bands.ts                    # rawToBand
    exam/session.ts                     # SessionState, actions, createSession, sessionReducer
    exam/annotations.ts                 # Annotation model, addHighlight, segmentText
    attempts.ts                         # Attempt type, buildResult
    settings.ts                         # Settings type + defaults
    ipc.ts                              # IeltsApi interface + channel names
  src/main/
    index.ts  window.ts  paths.ts  ipc.ts  protocol.ts
    fs/atomic.ts  fs/safePath.ts
    settings/store.ts  attempts/store.ts
    content/store.ts  content/updater.ts  content/hash.ts
  src/preload/index.ts
  src/renderer/
    index.html  main.tsx  App.tsx  strings.ts  api.ts
    styles/tokens.css  styles/global.css  motion/springs.ts
    components/  (Button, Card, Toggle, Segmented, ProgressBar, Toast, Spinner, PageTransition)
    screens/Home/  screens/Library/  screens/TestDetail/  screens/Results/  screens/Settings/
    exam/ExamScreen.tsx  exam/useSession.ts  exam/useTicker.ts
    exam/shell/{TopBar, InstructionStrip, BottomNav, SplitPane, ExamSettingsPanel, TimeUpDialog}.tsx
    exam/passage/{PassageView, AnnotatedText, SelectionMenu, NotesPanel}.tsx  exam/passage/selection.ts
    exam/questions/{QuestionGroupView, McqSingle, McqMulti, TrueFalse, Matching, GapFill, WordBank, ShortAnswer, DiagramLabel, InlineText}.tsx
  tests/ (mirrors src/ for unit tests)  e2e/ (Playwright)
```

---

### Task 1: Project scaffold, secure window, test tooling

**Files:**
- Create: whole skeleton from `npm create @quick-start/electron@latest ielts-app -- --template react-ts` (run in `/Users/desttex/Documents/Claude/`, then merge into existing `ielts-app/` keeping `docs/`), `src/main/window.ts`, `vitest.config.ts`, `.gitignore`, `LICENSE`
- Test: `tests/smoke.test.ts`

**Interfaces:**
- Produces: `createMainWindow(): BrowserWindow` in `src/main/window.ts`; npm scripts `dev`, `build`, `typecheck`, `test` (`vitest run`), `test:e2e` (filled in Task 15).

- [ ] **Step 1:** `git init` in `ielts-app/`, scaffold, install `motion react-router-dom zod`, dev-install `vitest jsdom @testing-library/react @testing-library/jest-dom @playwright/test tsx`.
- [ ] **Step 2:** Write `tests/smoke.test.ts`: `expect(1 + 1).toBe(2)` and run `npm test` → PASS. Configure Vitest: `environment: 'node'` by default, `environmentMatchGlobs` → `jsdom` for `tests/renderer/**`.
- [ ] **Step 3:** Implement `createMainWindow()`: 1280×800, min 1024×700, `webPreferences: { preload, contextIsolation: true, sandbox: true, nodeIntegration: false }`, `titleBarStyle: 'hiddenInset'` on macOS, `backgroundColor` = token `--bg` so there is no white flash, `show: false` + `ready-to-show`. Block `will-navigate` and `setWindowOpenHandler(() => ({ action: 'deny' }))`.
- [ ] **Step 4:** Add CSP meta to `src/renderer/index.html`: `default-src 'self'; img-src 'self' ielts-content: data:; media-src 'self' ielts-content:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'`.
- [ ] **Step 5:** Run `npm run typecheck && npm test && npm run build` → all succeed; `npm run dev` opens a window.
- [ ] **Step 6:** Commit `set up electron app with a locked-down window`.

### Task 2: Content schema, validator, CLI, format docs

**Files:**
- Create: `src/shared/config.ts`, `src/shared/content/schema.ts`, `src/shared/content/validate.ts`, `scripts/validate-content.ts`, `docs/content-format.md`
- Test: `tests/shared/content/validate.test.ts`

**Interfaces:**
- Produces (in `schema.ts`, all types are `z.infer` of the schemas):
  - `FORMAT_VERSION = 1`
  - `Choice = { key: string; text: string }`, `WordLimit = { maxWords: number; allowNumber: boolean }`
  - `Block = { id: string; type: 'paragraph'; label?: string; text: string } | { id: string; type: 'heading'; text: string } | { id: string; type: 'image'; src: string; alt: string }`
  - `QuestionGroup` discriminated union on `type`, every member has `id: string; instructions: string`:
    - `'mcq-single'`: `questions: { number: number; prompt: string; options: Choice[]; answer: string; explanation?: string }[]`
    - `'mcq-multi'`: `numbers: number[]; prompt: string; options: Choice[]; answer: string[]; explanation?: string` (`answer.length === numbers.length`)
    - `'tfng'`: `questions: { number; statement: string; answer: 'TRUE'|'FALSE'|'NOT GIVEN'; explanation? }[]`
    - `'ynng'`: same with `'YES'|'NO'|'NOT GIVEN'`
    - `'matching'`: `optionsTitle?: string; options: Choice[]; allowReuse: boolean; questions: { number; prompt; answer: string; explanation? }[]`
    - `'gap-fill'`: `title?: string; wordLimit: WordLimit; layout: 'text'|'table'; lines?: string[]; table?: string[][]; answers: Record<string, string[]>; explanations?: Record<string, string>` — gaps are `{{n}}` placeholders inside `lines`/`table` cells
    - `'word-bank'`: `title?: string; options: Choice[]; lines: string[]; answers: Record<string, string>; explanations?: Record<string, string>`
    - `'short-answer'`: `wordLimit: WordLimit; questions: { number; prompt; answer: string[]; explanation? }[]`
    - `'diagram-label'`: `wordLimit: WordLimit; image: { src: string; alt: string }; labels: { number; x: number; y: number; answer: string[]; explanation? }[]` (x, y are 0–100 percentages)
  - `Passage = { id: string; title: string; blocks: Block[]; groups: QuestionGroup[] }`
  - `Test = { formatVersion: 1; id: string /* ^[a-z0-9-]+$ */; title: string; kind: 'academic'|'general'; reading?: { passages: Passage[] } }`
  - `ManifestFile = { path: string; sha256: string; size: number }`, `ManifestEntry = { id; title; kind; sections: ('reading'|'listening'|'writing')[]; version: number; files: ManifestFile[] }`, `Manifest = { formatVersion: 1; tests: ManifestEntry[] }`
- Produces (in `validate.ts`):
  - `validateTest(json: unknown): { ok: true; test: Test } | { ok: false; errors: string[] }`
  - `validateManifest(json: unknown): { ok: true; manifest: Manifest } | { ok: false; errors: string[] }`
  - `groupNumbers(g: QuestionGroup): number[]`, `passageNumbers(p: Passage): number[]`
  - `isReadingExamEligible(t: Test): boolean` — reading present and numbers are exactly 1..40

- [ ] **Step 1: Write failing tests** in `validate.test.ts` (build fixtures with a small `makeTest()` helper):
  - valid minimal test → `ok: true`
  - `formatVersion: 2` → errors contain `"formatVersion"` and `"newer app"` wording (`"This test needs a newer app version"`)
  - duplicate question number across groups → error mentions `"question 5"` and `"duplicate"`
  - `gap-fill` with `{{7}}` in lines but no `answers["7"]` (and vice versa) → error
  - `mcq-single` answer `"E"` not among option keys → error
  - `mcq-multi` with `numbers.length !== answer.length` → error
  - image `src` of `"../x.png"` or `"/etc/x"` → error (`"unsafe path"`)
  - `isReadingExamEligible`: 40 contiguous numbers → true; 39 → false; 1..13 + 15..41 → false
  - error strings include a JSON path, e.g. `reading.passages[0].groups[2].questions[1].answer`
- [ ] **Step 2:** `npx vitest run tests/shared/content` → FAIL.
- [ ] **Step 3:** Implement schema with zod (strict objects; unknown keys rejected) and `validate.ts` cross-field checks with `superRefine`. Format errors as `"<path>: <message>"`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Implement `scripts/validate-content.ts <folder>`: validates `manifest.json`, every listed file exists, sha256 + size match, each `tests/<id>/test.json` passes `validateTest`, id in manifest equals id in test. Prints `✓ <id>` / `✗ <id>` + errors; exit code 1 on any failure. Add `"validate-content": "tsx scripts/validate-content.ts"` and also a `--write-hashes` flag that rewrites `files[]` (path/sha256/size) from disk for every test folder — this is how the owner publishes.
- [ ] **Step 6:** Write `docs/content-format.md` (English): folder layout, every question type with a minimal JSON example, `{{n}}` placeholders, optional words in brackets `"(the) river"`, word limits, publishing steps (`--write-hashes`, then validate, then push).
- [ ] **Step 7:** Commit `add content schema and validate-content script`.

### Task 3: Answer checking, scoring, band tables

**Files:**
- Create: `src/shared/scoring/normalize.ts`, `src/shared/scoring/score.ts`, `src/shared/scoring/bands.ts`
- Test: `tests/shared/scoring/*.test.ts`

**Interfaces:**
- Consumes: `QuestionGroup`, `Passage`, `WordLimit` (Task 2).
- Produces:
  - `type Responses = Record<number, string>` (exported from `score.ts`)
  - `normalizeAnswer(s: string): string`, `expandAlternatives(alt: string): string[]`, `countWords(s: string): { words: number; numbers: number }`
  - `isCorrect(group: QuestionGroup, n: number, responses: Responses): boolean`
  - `expectedAnswer(group: QuestionGroup, n: number): string` (display text, alternatives joined with `" / "`)
  - `scoreResponses(passages: Passage[], responses: Responses): { raw: number; total: number; perQuestion: Record<number, { correct: boolean; given: string | null; expected: string }> }`
  - `rawToBand(raw: number, table: 'listening' | 'reading-academic' | 'reading-general'): number`

- [ ] **Step 1: Write failing tests:**
  - `normalizeAnswer('  The  River. ')` → `'the river'`; curly `’` → `'`; `'15 %'` → `'15%'`
  - `expandAlternatives('(the) river bank')` → `['the river bank', 'river bank']`
  - gap-fill answer `['(the) river bank']`: `'River Bank'` ✓, `'the river bank.'` ✓, `'river'` ✗, empty ✗
  - word limit `{maxWords: 2, allowNumber: true}`: alternative `['three big dogs']` given `'three big dogs'` → ✗ (exceeds limit even if listed); `'3 dogs'` vs `['3 dogs']` ✓
  - tfng `'NOT GIVEN'` vs answer `'NOT GIVEN'` ✓, `'FALSE'` ✗
  - mcq-multi numbers `[14,15]`, answer `['B','D']`: responses `{14:'D',15:'B'}` → both ✓; `{14:'B',15:'C'}` → 14 ✓, 15 ✗; `{14:'B',15:'B'}` → only one ✓ (duplicates count once)
  - word-bank / matching compare keys exactly (case-insensitive)
  - `scoreResponses` over a 3-passage fixture: raw/total correct, unanswered → `given: null`
  - bands — academic reading: 40→9, 39→9, 38→8.5, 35→8, 33→7.5, 30→7, 27→6.5, 23→6, 19→5.5, 15→5, 13→4.5, 10→4, 8→3.5, 6→3, 4→2.5, 3→2, 1→1, 0→0; general reading: 40→9, 39→8.5, 37→8, 36→7.5, 34→7, 32→6.5, 30→6, 27→5.5, 23→5, 19→4.5, 15→4, 12→3.5, 9→3, 6→2.5, 4→2, 1→1, 0→0; listening: 39→9, 37→8.5, 35→8, 32→7.5, 30→7, 26→6.5, 23→6, 18→5.5, 16→5, 13→4.5, 10→4, 8→3.5, 6→3, 4→2.5, 3→2, 1→1, 0→0. Each table is a list of `[minRaw, band]` thresholds; also test one value just below each threshold.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Word-limit rule: a typed response is wrong if `countWords` exceeds `maxWords`, or contains a number when `allowNumber` is false; otherwise correct iff its normalized form equals any normalized expanded alternative. Duplicated mcq-multi picks count once; the first `k` numbers (k = correct picks) are marked correct.
- [ ] **Step 4:** Run → PASS. **Step 5:** Commit `add answer checking and band tables`.

### Task 4: Main-process storage (atomic files, settings, attempts, content store, protocol)

**Files:**
- Create: `src/main/paths.ts`, `src/main/fs/atomic.ts`, `src/main/fs/safePath.ts`, `src/main/content/hash.ts`, `src/main/settings/store.ts`, `src/main/attempts/store.ts`, `src/main/content/store.ts`, `src/main/protocol.ts`, `src/shared/settings.ts`, `src/shared/attempts.ts`
- Test: `tests/main/*.test.ts` (use a fresh `fs.mkdtemp` dir per test)

**Interfaces:**
- Consumes: Task 2 validators; `SessionState` type from Task 9 — to avoid a cycle, `src/shared/attempts.ts` declares `session: unknown` here and Task 9 narrows it to `SessionState`.
- Produces:
  - `getDataDir(): string` = `process.env.IELTS_DATA_DIR ?? app.getPath('userData')`; `contentDir()`, `attemptsDir()`, `settingsFile()`
  - `writeJsonAtomic(file: string, data: unknown): Promise<void>`; `readJsonSafe<T>(file: string, parse: (x: unknown) => T | null): Promise<T | null>`
  - `safeJoin(base: string, rel: string): string | null` — null for absolute, `..`, backslash tricks, or anything resolving outside `base`
  - `sha256File(file: string): Promise<string>`
  - `Settings = { contentManifestUrl: string; examFontScale: 'standard'|'large'|'extra-large'; examContrast: 'black-on-white'|'white-on-black'|'yellow-on-black'; candidateName: string }`, `DEFAULT_SETTINGS` (url = `DEFAULT_CONTENT_MANIFEST_URL`, `'standard'`, `'black-on-white'`, `'Candidate'`)
  - `createSettingsStore(file): { get(): Promise<Settings>; set(p: Partial<Settings>): Promise<Settings> }` — unknown/invalid fields fall back to defaults
  - `Attempt = { id: string; testId: string; testTitle: string; section: 'reading'; mode: 'practice'|'exam'; createdAt: string; updatedAt: string; session: unknown; result: AttemptResult | null }`, `AttemptResult = { raw: number; total: number; band: number | null }`, `AttemptSummary = Omit<Attempt, 'session'>`
  - `createAttemptStore(dir): { list(): Promise<AttemptSummary[]> /* newest first */; get(id): Promise<Attempt | null>; save(a: Attempt): Promise<void>; remove(id): Promise<void>; inProgress(): Promise<Attempt | null> /* newest with result === null */ }` — one file per attempt `<id>.json`
  - `InstalledTest = { id; title; kind; version: number; sections: string[]; valid: boolean; errors: string[]; examEligible: boolean }`
  - `createContentStore(dir): { listInstalled(): Promise<InstalledTest[]>; getTest(id): Promise<Test>; resolveAsset(id, rel): string | null; installFromDirectory(srcRoot: string, entry: ManifestEntry): Promise<void>; importFolder(folder: string): Promise<InstallReport> }`
  - `InstallReport = { installed: string[]; failed: { id: string; error: string }[] }` (in `src/shared/ipc.ts`, created here)
  - `registerContentScheme()` (call before `app.whenReady`, privileged: `standard, secure, supportFetchAPI, stream`) and `registerContentProtocol(store)` serving `ielts-content://test/<id>/<path>` via `resolveAsset`; 404 otherwise.
  - Layout on disk: `content/<id>/test.json`, `content/<id>/.meta.json` (`{ version }`), assets beside them.

- [ ] **Step 1: Write failing tests:**
  - `writeJsonAtomic` then `readJsonSafe` round-trips; a file containing `{"broken` → `readJsonSafe` returns `null` (no throw)
  - `safeJoin('/a', '../b')`, `('/a', '/etc/passwd')`, `('/a', 'x/../../b')`, `('/a', 'x\\..\\..\\b')` → null; `('/a', 'img/p.png')` → `/a/img/p.png`
  - settings: empty dir → defaults; `set({examContrast:'yellow-on-black'})` persists; garbage file → defaults
  - attempts: save 3, `list()` newest first; `inProgress()` returns newest unfinished; one corrupt file in the dir is skipped
  - content store: `installFromDirectory` with a correct hash installs; with one wrong sha256 throws `"hash mismatch: <path>"` and leaves a previously installed version of the same id intact and readable; an invalid `test.json` installs but lists as `valid: false` with errors; `resolveAsset('t1', '../../x')` → null
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. Install = copy all files to `content/.staging-<id>-<random>/`, verify every sha256 and size, then rename the old dir away, rename staging into place, delete the old dir. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `store settings, attempts and installed tests on disk`.

### Task 5: Remote content updater

**Files:**
- Create: `src/main/content/updater.ts`
- Test: `tests/main/updater.test.ts`

**Interfaces:**
- Consumes: `validateManifest`, `createContentStore`, `safeJoin`.
- Produces:
  - `type FetchLike = (url: string) => Promise<{ ok: boolean; status: number; arrayBuffer(): Promise<ArrayBuffer>; text(): Promise<string> }>`
  - `UpdateItem = { entry: ManifestEntry; status: 'new' | 'update' | 'installed' }` (in `src/shared/ipc.ts`)
  - `fetchManifest(url: string, fetchImpl: FetchLike): Promise<Manifest>` — throws readable errors: `"Could not reach content source"` (network), `"Content source returned 404"`, `"Content manifest is invalid: …"`
  - `diffManifest(m: Manifest, installed: InstalledTest[]): UpdateItem[]`
  - `installEntries(manifestUrl: string, entries: ManifestEntry[], store, fetchImpl: FetchLike, onProgress: (p: { id: string; done: number; total: number }) => void): Promise<InstallReport>`

- [ ] **Step 1: Write failing tests** with an in-memory fake `FetchLike`:
  - diff: installed v1 + manifest v2 → `'update'`; missing → `'new'`; same version → `'installed'`
  - happy path installs two entries, progress reaches `done === total` for each
  - second entry has a corrupted file → report `{ installed: ['a'], failed: [{ id: 'b', error: /hash mismatch/ }] }`, and a pre-existing `b` v1 is still readable
  - fetch throws (offline) → `fetchManifest` rejects with `"Could not reach content source"`
  - manifest file path `"../../evil"` → that entry fails with `"unsafe path"`; nothing written outside the data dir
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement: base URL = manifest URL with its last segment removed; download each file into a temp dir (`os.tmpdir()`), then `store.installFromDirectory(tempDir, entry)`; always clean up temp. Entries install sequentially. **Step 4:** Run → PASS. **Step 5:** Commit `download tests from the content repo`.

### Task 6: IPC bridge

**Files:**
- Create: `src/shared/ipc.ts` (extend), `src/main/ipc.ts`, `src/preload/index.ts`, `src/renderer/api.ts`; Modify: `src/main/index.ts`
- Test: `tests/main/ipc.test.ts` (handler functions tested directly, not through Electron)

**Interfaces:**
- Produces:
```ts
export interface IeltsApi {
  content: {
    listInstalled(): Promise<InstalledTest[]>
    getTest(id: string): Promise<Test>
    checkUpdates(): Promise<UpdateItem[]>
    install(ids: string[]): Promise<InstallReport>
    importFolder(): Promise<InstallReport | null> // null = dialog cancelled
    onProgress(cb: (p: { id: string; done: number; total: number }) => void): () => void
  }
  attempts: {
    list(): Promise<AttemptSummary[]>; get(id: string): Promise<Attempt | null>
    save(a: Attempt): Promise<void>; remove(id: string): Promise<void>; inProgress(): Promise<Attempt | null>
  }
  settings: { get(): Promise<Settings>; set(p: Partial<Settings>): Promise<Settings> }
  app: { version(): Promise<string> }
}
export const CH = { /* one string constant per method, e.g. contentList: 'content:list' */ } as const
```
  - `createHandlers(deps): Record<string, (...args: unknown[]) => Promise<unknown>>` in `src/main/ipc.ts`, then `registerIpc(handlers)`; `checkUpdates` reads the manifest URL from settings and uses global `fetch`; `install` re-fetches the manifest and installs the requested ids. Every handler validates its arguments (ids are `^[a-z0-9-]+$`; `attempts.save` validated with a zod schema) and rejects otherwise.
  - Preload exposes `window.ielts: IeltsApi` via `contextBridge.exposeInMainWorld`; `src/renderer/api.ts` exports `const api = window.ielts` with the global type declaration.
- [ ] **Step 1:** Failing tests: `attempts.save` with a non-object rejects; `content.getTest('../x')` rejects; `install(['ok'])` calls updater with that entry only.
- [ ] **Step 2–4:** Run → FAIL, implement, run → PASS. Wire `index.ts`: `registerContentScheme()` at top level, then on ready: protocol, IPC, window.
- [ ] **Step 5:** Commit `expose main process api to the renderer`.

### Task 7: Design system, app shell, routing, Home

**Files:**
- Create: `src/renderer/styles/tokens.css`, `styles/global.css`, `motion/springs.ts`, `components/*`, `strings.ts`, `App.tsx`, `screens/Home/*`
- Test: `tests/renderer/components.test.tsx`

**Interfaces:**
- Produces:
  - Tokens (CSS variables): `--red-600: #C8102E` (primary, IELTS-inspired, not the trademark logo), `--red-50`, neutrals `--gray-0…--gray-900`, `--bg: #F5F5F7`, `--surface: #FFFFFF`, `--text: #1D1D1F`, `--text-2: #6E6E73`, `--radius-s/m/l: 8/12/18px`, `--shadow-1/2`, `--font-ui: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, sans-serif`, `--font-exam: Arial, Helvetica, sans-serif`. Dark mode via `prefers-color-scheme` for the shell only.
  - `springs = { snappy: { type: 'spring', stiffness: 420, damping: 34 }, gentle: { type: 'spring', stiffness: 260, damping: 30 }, page: { type: 'spring', stiffness: 300, damping: 32, mass: 0.9 } }`
  - Components: `Button({ variant: 'primary'|'secondary'|'ghost'; size?: 's'|'m'|'l' })` (press scale 0.97 via `whileTap`), `Card` (hover lift `y: -2`), `Toggle`, `Segmented<T>({ value, options, onChange })` (sliding pill via `layoutId`), `ProgressBar({ value })`, `Toast` + `useToast()`, `Spinner`, `PageTransition` (opacity 0→1, y 8→0, `springs.page`).
  - Routes (HashRouter): `/` Home, `/library`, `/tests/:id`, `/session/:attemptId`, `/results/:attemptId`, `/settings`. Shell layout: left sidebar (Home, Kitabxana, Nəticələr later, Ayarlar) with `layoutId` active indicator; macOS traffic-light inset respected (`-webkit-app-region: drag` on the top strip). `/session/*` renders full-screen without the sidebar.
  - Home: greeting, three section cards — Reading (active → `/library`), Listening and Writing (disabled, "Tezliklə" badge); banner "Yarımçıq imtahan var — Davam et" when `api.attempts.inProgress()` returns one; last 3 results.
- [ ] **Step 1:** Failing tests: `Segmented` calls `onChange` with the clicked value; disabled `Card` link is not focusable/clickable; Home shows the resume banner when the mocked api returns an in-progress attempt.
- [ ] **Step 2–4:** Run → FAIL, implement, run → PASS.
- [ ] **Step 5:** Manual check in `npm run dev`: page transitions and sidebar indicator are smooth; DevTools Performance recording of a navigation shows no long tasks > 50 ms and no layout/paint storms. Note result in the commit message.
- [ ] **Step 6:** Commit `add design tokens, app shell and home screen`.

### Task 8: Library, Test detail, Settings screens

**Files:**
- Create: `screens/Library/*`, `screens/TestDetail/*`, `screens/Settings/*`
- Test: `tests/renderer/library.test.tsx`, `tests/renderer/testDetail.test.tsx`

**Interfaces:**
- Consumes: `api.content.*`, `api.settings.*`, `api.attempts.save`, `createSession` (Task 9 — TestDetail creates the attempt; if Task 9 is not merged yet, implement TestDetail last within this task).
- Produces:
  - Library: grid of installed tests (title, kind badge Academic/General, sections, "Yararsız" badge with expandable errors for `valid: false`). Toolbar: "Yenilikləri yoxla" → list of `UpdateItem`s with checkboxes (new/update preselected) → "Yüklə" with per-test `ProgressBar` from `onProgress`; failures shown per test with the error. "Qovluqdan idxal et" → `importFolder`. Empty state explains both options. Errors from `checkUpdates` shown as a toast with the message.
  - TestDetail `/tests/:id`: passages list. Two choices via `Segmented`: **Practice** (checkboxes per passage, timer `Toggle` default on, 20 min per selected passage) and **Real exam** (disabled with explanation unless `isReadingExamEligible`; shows "60 dəqiqə · 40 sual · fasiləsiz"). "Başla" creates `Attempt` (`crypto.randomUUID()`), saves it, navigates to `/session/:attemptId`.
  - Settings: content manifest URL (input + "Sıfırla" to default, validated as `https://` URL), exam font size and contrast (`Segmented`, with live preview box), candidate name, About section with app version and the disclaimer.
- [ ] **Step 1:** Failing tests: Library renders an invalid test with its error text; update flow calls `install` with only checked ids; TestDetail disables Real exam for a non-eligible test; Settings rejects `http://` URL.
- [ ] **Step 2–4:** Run → FAIL, implement, run → PASS. **Step 5:** Commit `add library, test detail and settings screens`.

### Task 9: Exam session reducer

**Files:**
- Create: `src/shared/exam/session.ts`; Modify: `src/shared/attempts.ts` (`session: SessionState`), add `buildResult(test: Test, s: SessionState): AttemptResult`
- Test: `tests/shared/exam/session.test.ts`

**Interfaces:**
- Consumes: `Test`, `Responses`, `scoreResponses`, `rawToBand`, `Annotation` (Task 11 type — define `Annotation` in `src/shared/exam/annotations.ts` in this task as `{ id: string; blockId: string; start: number; end: number; kind: 'highlight' | 'note'; note?: string }`; Task 11 adds the functions).
- Produces:
```ts
type SessionStatus = 'ready' | 'running' | 'paused' | 'submitted'
interface SessionState {
  mode: 'practice' | 'exam'; passageIds: string[]; status: SessionStatus
  timeLimitMs: number | null; remainingMs: number | null   // practice may go negative (overtime)
  responses: Responses; flagged: number[]; checkedPassageIds: string[]
  currentPassageIndex: number; currentQuestion: number | null; annotations: Annotation[]
}
type SessionAction =
  | { type: 'start' } | { type: 'tick'; deltaMs: number } | { type: 'pause' } | { type: 'resume' }
  | { type: 'answer'; number: number; value: string | null } | { type: 'toggleFlag'; number: number }
  | { type: 'goToPassage'; index: number } | { type: 'goToQuestion'; number: number }
  | { type: 'checkPassage'; passageId: string } | { type: 'submit' }
  | { type: 'addAnnotation'; annotation: Annotation } | { type: 'removeAnnotation'; id: string }
  | { type: 'setNote'; id: string; note: string } | { type: 'restore' }
createSession(test: Test, opts: { mode: 'practice' | 'exam'; passageIds?: string[]; timerEnabled?: boolean }): SessionState
sessionReducer(test: Test, s: SessionState, a: SessionAction): SessionState
questionLocation(test: Test, n: number): { passageIndex: number; groupId: string } | null
```
- [ ] **Step 1: Write failing tests:**
  - exam: `createSession` → all passages, `timeLimitMs === remainingMs === 3_600_000`, status `'ready'`
  - practice with 2 passages, timer on → `2_400_000`; timer off → `null`
  - `tick` only while `'running'`; exam tick past zero → `status 'submitted'`, `remainingMs 0`; practice tick past zero → status stays `'running'`, remainingMs negative
  - exam: `pause`, `checkPassage` are no-ops; practice: `pause`/`resume` work
  - `answer` after `'submitted'` is ignored; `answer` with `value: null` removes the key; answer in a checked passage (practice) is ignored
  - `goToQuestion(15)` sets `currentPassageIndex` to the passage containing 15
  - `restore` (used when reopening an in-progress attempt) sets `'running'` → `'paused'` so the user resumes explicitly; time is unchanged
  - `buildResult`: exam → band via `'reading-academic'`/`'reading-general'` by `test.kind`; practice with fewer than all passages → `band: null`; practice with all 40 → band computed
- [ ] **Step 2–4:** Run → FAIL, implement, run → PASS. **Step 5:** Commit `add exam session state`.

### Task 10: Exam shell (CD-IELTS layout)

**Files:**
- Create: `exam/ExamScreen.tsx`, `exam/useSession.ts`, `exam/useTicker.ts`, `exam/shell/*`
- Test: `tests/renderer/examShell.test.tsx`

**Interfaces:**
- Consumes: `sessionReducer`, `api.attempts.get/save`, `api.content.getTest`, `api.settings.get`.
- Produces:
  - `useSession(attemptId): { test: Test; attempt: Attempt; state: SessionState; dispatch(a: SessionAction): void } | { loading: true } | { error: string }` — on load dispatches `restore`; persists via `api.attempts.save` immediately after every non-tick action and at most every 5 s for ticks; on `'submitted'` saves with `result = buildResult(...)` then navigates to `/results/:attemptId`.
  - `useTicker(running: boolean, onTick: (deltaMs: number) => void)` — `setInterval(250)` measuring `performance.now()` deltas.
  - Layout (reference: the public British Council / IELTS computer-delivered familiarisation test), all in `--font-exam`, exam colours from settings contrast:
    - **TopBar** (white, 1px bottom border, 56px): left "Candidate" label + `candidateName` + `" – xxxxx"`; centre timer — `"NN minutes left"` while > 5 min, `"MM:SS left"` (red) under 5 min, practice overtime `"+MM:SS"`; right: Settings (opens ExamSettingsPanel: font size, contrast), Hide/Show timer, and in practice Pause.
    - **InstructionStrip** (light gray band): `"Part N"` bold + `"Read the text and answer questions X–Y."`
    - **SplitPane**: passage left, questions right, draggable vertical divider (min 30% each side, position kept for the session), each side scrolls independently.
    - **BottomNav** (fixed, 64px): for each part — collapsed `"Part N   a of b"` (answered count), the current part expanded into number buttons (answered = underline/filled, current = outlined, flagged = flag mark); click jumps to the question (scrolls it into view and focuses its input). Right side: a "Review" checkbox (toggleFlag on current question), previous/next arrows, and a "Submit" (exam: ✓ icon with confirm dialog "Submit your answers?"; practice: "Check answers" for the current passage + "Finish").
    - **TimeUpDialog** for exam auto-submit ("Time is up. Your answers have been submitted.").
  - Before start: a "ready" screen with test title, mode rules (exam: "60 minutes · no pause · auto-submit") and "Start test".
  - Keyboard: ←/→ previous/next question when focus is not in a text input.
  - Exam screens: no decorative animation.
- [ ] **Step 1:** Failing tests (mock api + fixture test): timer text formats (`3_600_000` → `"60 minutes left"`, `299_000` → `"04:59 left"`, practice `-61_000` → `"+01:01"`); clicking number 15 calls dispatch `goToQuestion 15`; Pause button absent in exam mode; nav shows `"Part 2   3 of 13"` for the fixture state.
- [ ] **Step 2–4:** Run → FAIL, implement, run → PASS. **Step 5:** Commit `build the exam screen layout`.

### Task 11: Passage view with highlights and notes

**Files:**
- Modify: `src/shared/exam/annotations.ts`; Create: `exam/passage/*`
- Test: `tests/shared/exam/annotations.test.ts`, `tests/renderer/passage.test.tsx`

**Interfaces:**
- Produces:
  - `addHighlight(list: Annotation[], a: Annotation): Annotation[]` — merges with overlapping/adjacent highlights in the same block (notes are never merged)
  - `clearRange(list, blockId, start, end): Annotation[]` — removes/trims highlights in range
  - `segmentText(text: string, anns: Annotation[]): { text: string; start: number; annotationIds: string[] }[]`
  - `selectionToRanges(root: HTMLElement, sel: Selection): { blockId: string; start: number; end: number }[]` in `exam/passage/selection.ts` — maps a DOM selection to per-block text offsets using `data-block-id` elements; cross-block selections become one range per block.
  - `PassageView({ passage, annotations, dispatch })`: blocks rendered with `AnnotatedText` (React text nodes only); paragraph labels (A, B, C…) bold; images via `ielts-content://test/<id>/<src>`. On text selection a small `SelectionMenu` appears: "Highlight", "Notes", "Clear". Notes show a marker; hovering/clicking opens the note text; `NotesPanel` lists all notes.
- [ ] **Step 1:** Failing tests: overlapping `[2,8]` + `[5,12]` → one `[2,12]`; adjacent `[2,5]` + `[5,9]` → `[2,9]`; `segmentText('abcdef', [[1,3]])` → `a | bc | def`; `clearRange` trimming middle splits into two; jsdom test: selection spanning two paragraphs → two ranges with correct offsets.
- [ ] **Step 2–4:** Run → FAIL, implement, run → PASS. **Step 5:** Commit `support highlights and notes in passages`.

### Task 12: Question renderers (all Reading types)

**Files:**
- Create: `exam/questions/*`
- Test: `tests/renderer/questions.test.tsx`

**Interfaces:**
- Produces: `QuestionGroupView({ group, responses, onAnswer: (n: number, v: string | null) => void, review?: Record<number, { correct: boolean; expected: string }>, locked: boolean })` dispatching to one component per type. Every question root has `id="q-<n>"` and its first input is focusable (BottomNav jumps to it). `InlineText(text)` renders instructions with `**bold**` and `*italic*` only, as React nodes.
  - `mcq-single`: radio list A–D. `mcq-multi`: checkboxes; cannot select more than `numbers.length`; picks map to numbers in ascending key order. `tfng` / `ynng`: radio of the three labels. `matching`: native `<select>` per question with option keys (options box above, `optionsTitle`), `allowReuse: false` greys out used keys. `gap-fill`: text lines/table with inline `<input>`s sized ~14ch, placeholder shows the question number, `spellcheck=false`, `autocomplete=off`. `word-bank`: lines with drop slots + the option bank; drag-and-drop (pointer events) **and** click-slot-then-click-option fallback; used options greyed. `short-answer`: prompt + input. `diagram-label`: image with absolutely positioned numbered inputs at `x%`,`y%`.
  - When `review` is given: correct → green tick, wrong → red cross + expected answer + explanation (if any); inputs disabled.
- [ ] **Step 1:** Failing tests: each type calls `onAnswer` with the right `(n, value)`; clearing a gap-fill input sends `null`; mcq-multi blocks a third pick when `numbers.length === 2`; matching with `allowReuse:false` disables a used option; word-bank click fallback fills slot 21 with key `'C'`; review mode shows expected text.
- [ ] **Step 2–4:** Run → FAIL, implement, run → PASS. **Step 5:** Commit `render all reading question types`.

### Task 13: Practice/exam flows and Results

**Files:**
- Modify: `exam/ExamScreen.tsx`; Create: `screens/Results/*`
- Test: `tests/renderer/results.test.tsx`, `tests/renderer/flow.test.tsx`

**Interfaces:**
- Consumes: Tasks 9–12.
- Produces:
  - Practice: "Check answers" dispatches `checkPassage` and switches that passage to review mode (Task 12 `review` prop from `scoreResponses`); "Finish" → confirm → `submit`.
  - Exam: Submit confirm → `submit`; auto-submit at 0 shows `TimeUpDialog`, then Results.
  - Results `/results/:attemptId`: big band number (counts up with a spring) or raw `x / y` when `band === null`; per-passage scores; table of every question (number, your answer, correct answer, ✓/✗) with filter "Yalnız səhvlər"; "Yenidən cəhd et" and "Kitabxanaya qayıt".
  - Home resume banner opens `/session/<inProgress.id>`; Library/TestDetail warn if starting a new attempt while one is in progress for the same test ("Köhnə cəhd silinsin?").
- [ ] **Step 1:** Failing tests: Results shows `7` for a band-7 attempt and `"18 / 27"` when band is null; "Yalnız səhvlər" hides correct rows; flow test: practice check locks inputs and shows the expected answer.
- [ ] **Step 2–4:** Run → FAIL, implement, run → PASS. **Step 5:** Commit `wire up practice and exam modes, add results`.

### Task 14: Original sample test + sample manifest

**Files:**
- Create: `sample-content/manifest.json`, `sample-content/tests/sample-academic-1/test.json`, `sample-content/tests/sample-academic-1/images/diagram.svg`

**Interfaces:**
- Consumes: Task 2 format and CLI.
- Produces: one fully original Academic Reading test (written for this project, not adapted from any published test): 3 passages of 750–900 words, 13/13/14 questions numbered 1–40, using every question type at least once (diagram-label uses the SVG). Passage 1 easy, 3 hardest. Every question has an explanation pointing to the paragraph.
- [ ] **Step 1:** Write the content. **Step 2:** `npm run validate-content -- sample-content --write-hashes` then `npm run validate-content -- sample-content` → `✓ sample-academic-1`, exit 0. **Step 3:** `isReadingExamEligible` is true (add assertion in `tests/shared/sample.test.ts` that loads the file). **Step 4:** Commit `add a sample academic reading test`.

### Task 15: End-to-end tests, README

**Files:**
- Create: `playwright.config.ts`, `e2e/reading.spec.ts`, `README.md`
- Test: `e2e/reading.spec.ts`

**Interfaces:**
- Consumes: everything; `IELTS_DATA_DIR` env (Task 4) to run against a temp data dir.
- [ ] **Step 1: Write e2e tests** (launch built app with `_electron.launch({ args: ['.'], env: { IELTS_DATA_DIR: tmp } })`):
  - import `sample-content/` via the folder importer (stub `dialog.showOpenDialog` with `electronApp.evaluate`) → test appears in Library
  - practice passage 1: answer q1 and q2, "Check answers" → q1 shows ✓ or ✗ and the expected answer
  - resume: start exam, answer q1, flag q3, close app, relaunch → Home shows resume banner → open → status paused, q1 answer and q3 flag present, timer value equal to the saved one
  - settings contrast `yellow-on-black` changes the exam background
- [ ] **Step 2:** `npm run build && npm run test:e2e` → PASS.
- [ ] **Step 3:** README (English, with a short Azerbaijani section at the top): what it is, disclaimer, download/install (Phase 4 links placeholder), how to open unsigned app on macOS (right-click → Open / System Settings → Privacy & Security → "Open Anyway") and Windows SmartScreen ("More info" → "Run anyway"), how content updates work and how to change the content source, how to build from source (`npm i`, `npm run dev`), link to `docs/content-format.md`, license.
- [ ] **Step 4:** Full check: `npm run typecheck && npm test && npm run build && npm run test:e2e` → all green. **Step 5:** Commit `add e2e tests and readme`.
