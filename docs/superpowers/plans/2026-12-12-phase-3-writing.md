# Phase 3 — Writing + Gemini Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Students write IELTS Task 1 and Task 2 answers in an editor that behaves like computer-delivered IELTS (Practice or a strict 60-minute Exam), and can have each answer graded on the four public criteria with their own Gemini API key.

**Architecture:** Writing becomes a third section next to Reading and Listening. The session reducer stays the single state machine: the two tasks are its "parts", and each essay is stored as `responses[taskNumber]`, so autosave, resume and auto-submit come for free. Gemini lives only in the main process: the key is encrypted with Electron `safeStorage`, the renderer asks main to grade by attempt id and task id, and main loads the essay and the prompt itself, calls Gemini, validates the JSON and saves the grade into the attempt.

**Tech Stack:** unchanged (Electron 44, React 19, TS, zod, motion, Vitest, Playwright). Gemini is called over REST with Node's `fetch`; no SDK, no new runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-11-ielts-local-app-design.md` (§2 Writing, §8, §9 Gemini, §10 item 3). Earlier plans for context: `docs/superpowers/plans/2026-12-11-phase-1-foundation-reading.md`, `docs/superpowers/plans/2026-12-12-phase-2-listening.md`.

## Global Constraints

- Everything in the Phase 1 and Phase 2 Global Constraints still applies: security rules, human-looking code, commit trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, English UI strings in `strings.ts`, exam screens 1:1 with computer-delivered IELTS and no decorative motion, no new runtime dependencies.
- Writing exam: one 60-minute timer for both tasks (`WRITING_EXAM_TIME_MS = 3_600_000`), automatic submit at 0, essays included.
- Writing practice: timer optional, `PRACTICE_MS_WRITING = { 1: 20 * 60_000, 2: 40 * 60_000 }` summed over the selected tasks.
- Minimum words: Task 1 = 150, Task 2 = 250 (from `test.json`, these are the defaults the validator requires).
- Essay length cap: 10_000 characters per task (reducer truncates, attempt schema enforces).
- Editor: `spellCheck={false}`, `autoCorrect="off"`, `autoCapitalize="off"` (the real test has no spell check). In Exam mode, paste is allowed only for text copied from the student's own Writing answers in this session; in Practice, paste is free.
- Word count (`countEssayWords`): whitespace-separated tokens that contain at least one letter or digit.
- Task band = mean of the four criteria rounded to the nearest 0.5 with `Math.round(x * 2) / 2`. Writing band = `(task1 + 2 × task2) / 3`, same rounding, only when both tasks are graded.
- Gemini: called only from main; the key never crosses IPC to the renderer. Sent: task prompt text, Task 1 image (multimodal), the essay and its word count. The first time a key is added, the app explains this once; pressing "Grade" is consent each time. Model is a setting; empty means "pick automatically" from the key's model list.
- Endpoint: `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`, header `x-goog-api-key`, `generationConfig.responseMimeType = "application/json"` with `responseJsonSchema`. Models list: `GET https://generativelanguage.googleapis.com/v1beta/models`. Request timeout 60 s.
- The prompt describes the public band criteria in our own words. Do not paste the official band descriptor tables.
- Without a key Writing still works; results show the sample answer (if any) and a "Add a Gemini key in Settings" link instead of a grade.

## Review Focus

1. **App closed or crashed mid-essay.** On resume the essay text is exactly what was typed (last keystroke within the save debounce) and the remaining time is unchanged. (Task 2 unit test, Task 9 e2e.)
2. **Gemini misbehaves:** malformed or non-JSON reply, bands outside 0–9 or not in 0.5 steps, blocked prompt (`promptFeedback.blockReason`), `finishReason` other than `STOP`, 400/401/403 bad key, 404 model, 429 quota, network down, timeout. Each gives a clear message, the attempt is unchanged and "Grade" can be pressed again. (Task 3 tests.)
3. **The key leaks.** No IPC result, log line, error message or saved file other than the encrypted key file contains the key. (Task 4 test greps handler results and error strings.)
4. **Paste and editing in Exam.** Paste from outside is blocked, but typing, undo/redo, selection, cut/copy/paste inside the student's own answers, IME and emoji still work; a 50_000-character paste in Practice is truncated to 10_000. (Task 5 tests.)
5. **Grading twice or leaving the screen.** Double-clicking "Grade" sends one request; leaving the Results screen while grading still saves the grade into the attempt. (Task 4 in-flight guard test, Task 6 UI test.)

---

### Task 1: Writing content format

**Files:** Modify `src/shared/content/schema.ts`, `src/shared/content/parts.ts`, `src/shared/content/validate.ts`, `docs/content-format.md`. Test: `tests/shared/content/writing.test.ts`.

**Interfaces — Produces:**
- `writingTaskSchema = { id: string; number: 1 | 2; title: string; prompt: Block[]; minWords: number; sampleAnswer?: Block[] }`. `testSchema.writing?: { tasks: WritingTask[] }`. `FORMAT_VERSION` stays 1 (the field is optional).
- `type WritingTask`, exported.
- `Section = 'reading' | 'listening' | 'writing'`. `sectionParts(test, 'writing')` returns the tasks as `Part` with `groups: []`.
- `isWritingExamEligible(t: Test): boolean` — exactly tasks 1 and 2.
- Validator rules: task numbers unique and in {1, 2}; `minWords` 150 for Task 1 and 250 for Task 2; Academic Task 1 must contain one `image` block; Writing images must be `.png` or `.jpg`/`.jpeg` (Gemini can't read SVG); image files must exist like other images.
- `docs/content-format.md` gets a `## Writing` section with a short example.

- [ ] **Step 1: Failing tests:** a valid two-task writing section parses; duplicate task number → error; Academic Task 1 without an image → error; Task 1 SVG image → error; `minWords` 200 on Task 1 → error; `isWritingExamEligible` true for tasks 1+2, false for only Task 2; `sectionParts(test, 'writing')` gives 2 parts with empty groups.
- [ ] **Step 2:** Implement. Run `npx vitest run tests/shared` → PASS.
- [ ] **Step 3:** Commit `add writing to the content format`.

### Task 2: Writing session rules

**Files:** Modify `src/shared/exam/session.ts`, `src/shared/attempts.ts`, `src/shared/config.ts`. Create `src/shared/writing.ts`. Test: `tests/shared/exam/writing-session.test.ts`.

**Interfaces — Consumes:** Task 1 `Section`, `sectionParts`, `WritingTask`.
**Produces:**
- `config.ts`: `WRITING_EXAM_TIME_MS = 3_600_000`, `PRACTICE_MS_WRITING: Record<1 | 2, number>`, `ESSAY_MAX_CHARS = 10_000`, `MIN_WORDS_TO_GRADE = 20`.
- `createSession(test, { section: 'writing', ... })`: exam `timeLimitMs = WRITING_EXAM_TIME_MS`; practice timer = sum of `PRACTICE_MS_WRITING` for the selected tasks when `timerEnabled`. `audio: null`.
- The `answer` action with `number` = task number stores the essay, truncated to `ESSAY_MAX_CHARS`. `checkPart` is a no-op for writing.
- `src/shared/writing.ts`:
  - `countEssayWords(text: string): number`.
  - `type CriterionGrade = { band: number; comment: string }`.
  - `type WritingGrade = { model: string; gradedAt: string; wordCount: number; taskResponse: CriterionGrade; coherence: CriterionGrade; lexical: CriterionGrade; grammar: CriterionGrade; strengths: string[]; improvements: string[] }`, plus `writingGradeSchema` (zod; bands 0–9 in 0.5 steps, comments ≤ 2000 chars, ≤ 6 list items).
  - `taskBand(g: WritingGrade): number` and `writingBand(t1: WritingGrade | undefined, t2: WritingGrade | undefined): number | null` per Global Constraints.
- `attempts.ts`: `section` enum gains `'writing'`; optional `grades?: Partial<Record<'1' | '2', WritingGrade>>`; essay responses validated `max(ESSAY_MAX_CHARS)`. `buildResult` for writing returns `{ raw: 0, total: 0, band: null }` (the band comes from `writingBand` at display time).

- [ ] **Step 1: Failing tests:** exam time limit 3_600_000; practice Task 2 only with timer → 2_400_000; answer to task 2 stores text, 12_000 chars → 10_000; `restore` keeps both essays; `countEssayWords("It's 2026 — a new year.  ")` → 5; `taskBand` of 6, 6.5, 7, 6.5 → 6.5; task bands 6 and 7 → `writingBand` 6.5 ((6 + 14) / 3 = 6.67, ×2 = 13.33 → 13 → 6.5); task bands 6.5 and 6.5 → 6.5; `writingBand(g, undefined)` → null; schema rejects band 6.3 and 9.5; an old reading attempt without `grades` still parses.
- [ ] **Step 2:** Implement. Run `npx vitest run` → PASS (Reading and Listening tests unchanged).
- [ ] **Step 3:** Commit `add writing session rules`.

### Task 3: Gemini key store and client

**Files:** Create `src/main/gemini/keyStore.ts`, `src/main/gemini/client.ts`, `src/main/gemini/prompt.ts`. Test: `tests/main/gemini.test.ts`.

**Interfaces — Consumes:** Task 2 `WritingGrade`, `writingGradeSchema`, `countEssayWords`.
**Produces:**
- `type SecretBox = { isEncryptionAvailable(): boolean; encryptString(s: string): Buffer; decryptString(b: Buffer): string }` (Electron `safeStorage` fits it).
- `createKeyStore(file: string, box: SecretBox): { has(): Promise<boolean>; get(): Promise<string | null>; set(key: string): Promise<void>; remove(): Promise<void> }`. File written atomically with mode 0o600. `set` throws `Secure storage is not available on this computer` when `isEncryptionAvailable()` is false. A corrupt file reads as no key.
- `type HttpLike = (url: string, init: { method: 'GET' | 'POST'; headers: Record<string, string>; body?: string; signal: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>`.
- `type GeminiError = 'invalid-key' | 'model' | 'quota' | 'offline' | 'timeout' | 'blocked' | 'bad-response'`; `class GeminiFailure extends Error { code: GeminiError }`. Error messages never include the key.
- `listModels(http: HttpLike, key: string): Promise<string[]>` — names (without `models/`) whose `supportedGenerationMethods` include `generateContent`.
- `pickModel(names: string[]): string | null` — prefer a name containing `flash` and not `lite`, `image`, `tts`, `live` or `embedding`, highest version number first; then any `flash`; then the first name.
- `buildGradeRequest(input: { task: WritingTask; promptText: string; image: { mimeType: string; data: string } | null; essay: string; wordCount: number; kind: 'academic' | 'general' }): object` in `prompt.ts`. The instructions name the four criteria (Task Achievement for Task 1 or Task Response for Task 2, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy) in our own words, say that under `minWords` must lower Task Achievement/Response, ask for whole or half bands, and English comments a student can act on. `responseJsonSchema` mirrors `WritingGrade` without `model`, `gradedAt`, `wordCount`.
- `gradeEssay(http: HttpLike, key: string, model: string, input): Promise<WritingGrade>` — 60 s `AbortController` timeout; maps 400 with `API_KEY_INVALID`, 401, 403 → `invalid-key`; 404 → `model`; 429 → `quota`; fetch rejection → `offline`; abort → `timeout`; `promptFeedback.blockReason` or no candidates → `blocked`; `finishReason !== 'STOP'`, non-JSON text, or schema failure → `bad-response`. Fills `model`, `gradedAt` (ISO), `wordCount`.

- [ ] **Step 1: Failing tests** (fake `HttpLike` and fake `SecretBox`): key round-trips and the file content is not the plain key; unavailable encryption → set throws; corrupt file → `get()` null; `listModels` filters; `pickModel(['gemini-3.5-flash-lite','gemini-4-flash','gemini-3-flash','text-embedding-5'])` → `gemini-4-flash`; request sends `x-goog-api-key` header and the image as `inlineData`; each status/reply case above → its `GeminiError`; band 6.3 in the reply → `bad-response`; a valid reply → grade with model and word count; no thrown message contains the key string.
- [ ] **Step 2:** Implement. Run `npx vitest run tests/main` → PASS.
- [ ] **Step 3:** Commit `add gemini key store and grading client`.

### Task 4: Gemini IPC and grading flow

**Files:** Modify `src/main/ipc.ts`, `src/main/index.ts`, `src/preload/index.ts`, `src/shared/ipc.ts`, `src/shared/settings.ts`, `src/main/settings/store.ts`. Test: extend `tests/main/ipc.test.ts`.

**Interfaces — Consumes:** Task 3 everything; Task 2 attempt `grades`.
**Produces:**
- `Settings.geminiModel: string` (default `''` = automatic), patchable (`z.string().max(80).regex(/^[a-z0-9.\-]*$/)`).
- New channels on `IeltsApi`:
  - `gemini.status(): Promise<{ hasKey: boolean; model: string }>` (`model` = setting or the picked one).
  - `gemini.setKey(key: string): Promise<{ ok: true } | { ok: false; error: GeminiError | 'storage' }>` — key `z.string().trim().min(20).max(200)`; checks it with `listModels` before saving; saves the picked model if the setting is empty.
  - `gemini.removeKey(): Promise<void>`.
  - `gemini.models(): Promise<string[]>`.
  - `gemini.grade(attemptId: string, task: 1 | 2): Promise<{ ok: true; grade: WritingGrade } | { ok: false; error: GeminiError | 'no-key' | 'too-short' | 'not-submitted' }>` — main loads the attempt and the test, requires `status === 'submitted'`, refuses under `MIN_WORDS_TO_GRADE`, reads the Task 1 image from the content store as base64, calls `gradeEssay`, writes `grades[task]` into the attempt atomically, returns the grade. A second call for the same attempt and task while one is running returns the same promise.
- `HandlerDeps` gains `http: HttpLike` and `keys: KeyStore`; `index.ts` wires `safeStorage` and global `fetch`. In unpackaged builds only, env `IELTS_GEMINI_URL` overrides the API base URL (for e2e).

- [ ] **Step 1: Failing tests:** grade on an unsubmitted attempt → `not-submitted`; 10-word essay → `too-short`, no HTTP call; no key → `no-key`; success saves `grades['2']` to the attempt file; two parallel calls → one HTTP call; `setKey` with a key the fake API rejects → `invalid-key` and nothing stored; JSON-stringified results of every gemini handler and every thrown error never contain the key; `settings.set({ geminiModel: 'Bad Model!' })` rejected.
- [ ] **Step 2:** Implement. Run `npx vitest run` and `npm run typecheck` → PASS.
- [ ] **Step 3:** Commit `grade essays through the main process`.

### Task 5: Writing exam and practice screen

**Files:** Modify `src/renderer/exam/ExamScreen.tsx`, `shell/InstructionStrip.tsx`, `shell/BottomNav.tsx`, `src/renderer/exam/numbers.ts`, `strings.ts`. Create `src/renderer/exam/writing/WritingView.tsx`, `writing/EssayEditor.tsx`, `writing/writing.module.css`. Test: `tests/renderer/writing.test.tsx`.

**Interfaces — Consumes:** Task 1, Task 2.
**Produces / behaviour:**
- Layout like the real test: the existing `SplitPane` with the task prompt (rendered with the passage block components, no annotations) on the left and the editor on the right; "Words: N" under the editor. Instruction strip: "Part 1  You should spend about 20 minutes on this task. Write at least 150 words." (Task 2: 40 minutes, 250 words).
- Bottom nav: "Part 1" / "Part 2" buttons switch tasks; no question numbers; Review checkbox hidden.
- `EssayEditor({ value, onChange, mode, clipboard })`: a `<textarea>` with the Global Constraints attributes. `clipboard` is a session-scoped ref holding the last text copied or cut from any essay editor; in exam mode `onPaste` calls `preventDefault()` unless the pasted text equals it. Drag-and-drop of outside text is also blocked in exam mode.
- Typing dispatches `answer` (the existing save queue debounces disk writes).
- Practice: no "Check answers"; "Finish" submits. Exam: auto-submit at 0 as in other sections.

- [ ] **Step 1: Failing tests:** word count updates while typing; exam paste of outside text is blocked and own copied text is allowed; practice paste works and is truncated at 10_000; switching Part 1 → Part 2 keeps both texts; textarea has `spellcheck="false"`; time-up submits with the essay in the saved attempt; Reading and Listening screens unaffected (existing tests pass).
- [ ] **Step 2:** Implement. Run `npx vitest run`, `npm run typecheck`, `npm run lint` → PASS.
- [ ] **Step 3:** Commit `add writing exam and practice screen`.

### Task 6: Writing results and Gemini settings

**Files:** Modify `src/renderer/screens/Results/Results.tsx`, `src/renderer/screens/Settings/Settings.tsx`, `strings.ts`. Create `src/renderer/screens/Results/WritingResults.tsx`, `src/renderer/screens/Settings/GeminiSettings.tsx`. Test: `tests/renderer/writingResults.test.tsx`, `tests/renderer/geminiSettings.test.tsx`.

**Interfaces — Consumes:** Task 2 `taskBand`, `writingBand`, `countEssayWords`; Task 4 `api.gemini.*`.
**Behaviour:**
- Results, per task: the essay, word count with a warning when under `minWords`, then either the grade (four criteria with band and comment, task band, strengths, improvements, model name) or a "Grade with Gemini" button. The button is disabled while grading (spinner text "Grading… this can take up to a minute"). Each `GeminiError` maps to a plain English message with a "Try again" button; `no-key` shows a link to Settings. Writing band appears when both tasks are graded, otherwise "Grade both tasks to see your Writing band". The sample answer, if present, is behind a "Show sample answer" toggle.
- Settings, new "Writing feedback (Gemini)" section: status ("Key saved" / "No key"), a password input + "Save key". The first save shows a one-time explanation dialog: what is sent (task, Task 1 image, your answer) and that it goes only to Google when you press Grade. Then: model select (from `api.gemini.models()`, first option "Automatic"), "Remove key", and a "How to get a free key" link to the guide section.
- App motion rules as on other app screens (not exam).

- [ ] **Step 1: Failing tests:** ungraded task shows the button; a successful grade renders four criteria and task band; `quota` error shows its message and "Try again"; double click calls `api.gemini.grade` once; unmounting during grading doesn't throw; writing band shown only when both graded; Settings first save shows the explanation once, then saves; invalid key shows the error and no "Key saved".
- [ ] **Step 2:** Implement. Run `npx vitest run`, typecheck, lint → PASS.
- [ ] **Step 3:** Commit `show writing feedback and gemini settings`.

### Task 7: Writing across the app

**Files:** Modify `screens/Home/Home.tsx`, `screens/Library/Library.tsx`, `screens/TestDetail/TestDetail.tsx`, `screens/Results/ResultsList.tsx`, `strings.ts`. Tests: update `library`, `testDetail`, `results` renderer tests.

- Home: the Writing card is enabled → `/library?section=writing`.
- Library: `section=writing` filter.
- TestDetail: the Segmented control gains "Writing" when the test has it; tasks listed with "at least 150 words · about 20 minutes"; practice lets the student pick Task 1, Task 2 or both; exam enabled by `isWritingExamEligible` with "60 minutes · 2 tasks".
- ResultsList and Home recent results show "Writing" and the Writing band or "Not graded".

- [ ] **Step 1:** Failing tests for the filter, the Writing tab, the exam text and the list label. **Step 2:** Implement, run the full suite. **Step 3:** Commit `show writing tests across the app`.

### Task 8: Original sample Writing test

**Files:** Create `scripts/make-sample-chart.mts` (renders an SVG to PNG with Playwright's Chromium, dev only), `sample-content/tests/sample-academic-1/images/writing-task1.svg` and `.png`. Modify the sample `test.json`, `manifest.json`, `tests/shared/sample.test.ts`.

- Task 1: an original bar or line chart with invented data (e.g. visitors to three museums in a fictional town, 2015–2025), prompt in the usual Task 1 wording, `minWords` 150.
- Task 2: an original opinion question, `minWords` 250.
- An original sample answer for each, about band 7 quality, clearly titled "Sample answer".
- Content must be original; nothing from Cambridge or other published books.
- `npm run validate-content -- sample-content --write-hashes` passes; `sample.test.ts` checks `isWritingExamEligible` and the PNG exists.
- Commit `add a sample writing test`.

### Task 9: End-to-end tests, guides and README

**Files:** Create `e2e/writing.spec.ts`, `e2e/fakeGemini.ts` (a tiny `http.createServer` returning canned responses). Modify `scripts/take-screenshots.mts`, `docs/guide.md`, `README.md`.

- E2E (app launched with `IELTS_GEMINI_URL` pointing to the fake server):
  - Practice Task 2: type 260 words, Finish, add a key in Settings (fake accepts it), Grade → four criteria visible.
  - Exam resume: type into Task 1, close the app, relaunch, Continue → same text, timer not reset.
  - Fake returns 429 → quota message and "Try again" works on the next call.
  - Exam paste from outside is blocked (write to the clipboard with `electron.clipboard` in the main process, paste, text unchanged).
- Guides: step-by-step sections with annotated screenshots (ring, arrow, step number via the existing `annotate` helper) for the Writing editor, Results grading, and Gemini settings including the explanation dialog. "How to get a free Gemini key" is a numbered text guide with a link to Google AI Studio (we cannot screenshot Google's site with our script), ending with an annotated app screenshot of where to paste the key.
- README: Writing in the feature list, roadmap (Phase 3 done), a privacy note on what goes to Gemini, and the key guide link. Keep the existing README layout rules (sections, `---`, button images, Author section, short Azerbaijani intro).
- Full check: typecheck, unit, lint, build, e2e 3 consecutive green runs, `npm run screenshots`. Commit `add writing e2e tests and guides`.
