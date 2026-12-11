# Phase 2 — Listening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Students take Listening tests (4 parts, 40 questions) in Practice mode (free audio controls, transcript after checking) or a strict Exam mode that works like computer-delivered IELTS: sound check, the audio plays once and moves through the parts by itself, then 2 minutes to check answers and an automatic submit.

**Architecture:** Builds on Phase 1. The session reducer becomes section-aware: Reading and Listening share one state shape, with "parts" instead of "passages". Listening adds an audio position to the session so that a closed or crashed app resumes exactly where the audio stopped. Audio is served through the existing `ielts-content://` protocol with HTTP range support, and the updater streams large files to disk.

**Tech Stack:** unchanged (Electron 44, React 19, TS, zod, motion, Vitest, Playwright). The sample audio is generated with the macOS `say` and `afconvert` tools by a script in this repo, so it is original and free to distribute.

**Spec:** `docs/superpowers/specs/2026-12-11-ielts-local-app-design.md` (§10 item 2). Phase 1 plan for context: `docs/superpowers/plans/2026-12-11-phase-1-foundation-reading.md`.

## Global Constraints

- Everything in the Phase 1 plan's Global Constraints still applies. That covers security, human-looking code, the commit rule with the `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` trailer, English UI strings in `strings.ts`, and English exam screens with no decorative motion.
- Listening exam timing: the time limit is the sum of the part durations (`durationSec × 1000`) plus `LISTENING_REVIEW_MS = 120_000`. The timer counts down during the audio and the review. Submission is automatic at 0.
- Exam audio: no pause, no seeking, no replay. Volume is the only control, persisted in settings as `audioVolume` (0–1, default 0.8). Parts advance automatically when a part's audio ends. The student can still look at and answer any part's questions at any time, as in the real test.
- Practice audio: play/pause, −5 s / +5 s, a seek bar and restart for the selected part. The transcript is shown only after "Check answers".
- Audio formats: `.m4a` (AAC) or `.mp3`. Chromium in Electron plays both.
- Band table for Listening: `rawToBand(raw, 'listening')` (it already exists).
- No new runtime dependencies.

## Review Focus

1. **App closed or crashed mid-audio in an exam.** On resume the student sees the paused overlay. "Continue" resumes the same part at the saved position (within 2 s), with the remaining time unchanged. (Tasks 3 and 9.)
2. **Audio file missing, corrupt or unplayable.** Show a clear message ("The audio for Part N could not be played") instead of a frozen exam. In an exam, the student can still answer and submit, and the timer keeps running. (Task 6.)
3. **A large audio download fails halfway, or the file is bigger than the manifest says.** The install fails cleanly and the old version stays. Memory stays flat because files stream to disk. (Task 4.)
4. **Seeking in practice works.** It needs range requests in the protocol. Without them Chromium cannot seek and resets to 0. (Task 4.)
5. **Old Reading behaviour is unchanged after the rename.** All Phase 1 unit and e2e tests still pass. (Task 1.)

---

### Task 1: Section-aware session (rename passages → parts)

**Files:** Modify `src/shared/exam/session.ts`, `src/shared/attempts.ts`, every renderer/test file that uses `passageIds`, `checkedPassageIds`, `currentPassageIndex`, `checkPassage`, `goToPassage` (≈31 sites; find with grep).

**Interfaces — Produces:**
- `SessionState` fields renamed: `partIds`, `checkedPartIds`, `currentPartIndex`. New field `section: 'reading' | 'listening'`.
- Actions renamed: `checkPart { partId }` and `goToPart { index }`.
- `createSession(test, { section, mode, partIds?, timerEnabled? })`. `section` defaults to `'reading'` only inside tests, through a helper. The exported signature requires it.
- `Attempt.section: 'reading' | 'listening'`.
- `sectionParts(test, section): Part[]` in `src/shared/content/parts.ts` returns the reading passages or the listening parts behind a common shape `{ id, title, groups }`. Scoring helpers accept `Part[]`.
- There are no released users, so stored attempts need no migration.

- [ ] **Step 1:** Rename across `src/` and `tests/` and add the `section` field. Reading behaviour must not change.
- [ ] **Step 2:** `npm run typecheck && npm test && npm run lint && npm run build && npm run test:e2e`. Everything passes and the e2e count is still 4.
- [ ] **Step 3:** Commit `make the exam session work for any section`.

### Task 2: Listening content format

**Files:** Modify `src/shared/content/schema.ts`, `validate.ts`, `scripts/validate-content.ts`, `docs/content-format.md`. Test: `tests/shared/content/listening.test.ts`.

**Interfaces — Produces:**
- `ListeningPart = { id; title; audio: { src: string /* test-folder relative, safe path, .m4a|.mp3 */; durationSec: number /* > 0 */ }; transcript?: Block[]; groups: QuestionGroup[] }`
- `Test.listening?: { parts: ListeningPart[] }`
- `isListeningExamEligible(t)`: exactly 4 parts and question numbers exactly 1..40.
- `validateTest` applies the existing cross-field checks (duplicate numbers, gap keys, option keys) to listening groups as well. Reading and listening numbering are independent; each runs 1..40.
- validate-content checks that every audio src exists, is listed in the manifest files and has an allowed extension. Messages: `missing audio: <src>` / `audio not in manifest files: <src>`.

- [ ] **Step 1: Failing tests.**
  - A valid 4-part test → ok and eligible.
  - 3 parts → not eligible.
  - Audio `src` `../x.m4a` → `unsafe path`.
  - `.wav` → error containing `m4a or mp3`.
  - `durationSec: 0` → error.
  - A duplicate number inside listening → error.
  - The same number used in reading and in listening → ok.
- [ ] **Step 2:** Implement. **Step 3:** Docs: add a Listening section with a full part example and a note about the 2-minute review. **Step 4:** Commit `add listening to the content format`.

### Task 3: Listening session rules

**Files:** Modify `src/shared/exam/session.ts`, `src/shared/attempts.ts`, `src/shared/config.ts` (adds `LISTENING_REVIEW_MS = 120_000`). Test: `tests/shared/exam/listening-session.test.ts`.

**Interfaces — Produces:**
- `SessionState.audio: { partIndex: number; positionMs: number; finished: boolean } | null`. It is non-null only for listening.
- Actions:
  - `{ type: 'audioProgress'; positionMs: number }` stores the position. Only allowed while running.
  - `{ type: 'audioEnded' }`. In an exam it moves to the next part (`partIndex + 1`, `positionMs 0`) and sets `currentPartIndex` to it. After the last part it sets `finished: true`.
  - In practice, `audioEnded` only sets `positionMs` to the end.
- Exam: `createSession` for listening sets `timeLimitMs = Σ durationSec×1000 + LISTENING_REVIEW_MS`.
- `inReview(s): boolean` is true when the audio is finished in exam mode.
- Practice listening: the timer is optional, `PRACTICE_MS_PER_PART_LISTENING = 10 * 60_000`.
- `buildResult` uses the `'listening'` band table for listening. Partial practice gets `band: null`.

- [ ] **Step 1: Failing tests.**
  - Exam time limit for durations [300, 310, 320, 330] → `1_260_000 + 120_000`.
  - `audioEnded` ×4 → `finished` with `partIndex` 3.
  - `audioProgress` ignored while paused.
  - `restore` keeps the audio position.
  - Practice `audioEnded` doesn't advance the part.
  - `buildResult` gives a listening band.
  - Reading sessions have `audio: null`.
- [ ] **Step 2:** Implement. **Step 3:** Commit `add listening session rules`.

### Task 4: Range requests and streamed downloads

**Files:** Modify `src/main/protocol.ts` (extract the pure range logic to `src/main/content/range.ts`) and `src/main/content/updater.ts`. Tests: `tests/main/range.test.ts`, `tests/main/updater.test.ts`.

**Interfaces — Produces:**
- `parseRange(header: string | null, size: number): { start: number; end: number } | 'invalid' | null`. A null header means the whole file. It supports `bytes=a-b`, `bytes=a-` and `bytes=-n`.
- Protocol behaviour:
  - With a range → `206` with `Content-Range: bytes a-b/size` and `Accept-Ranges: bytes`.
  - Without one → `200` with `Accept-Ranges`.
  - Invalid → `416`.
  - The body streams from `fs.createReadStream(file, {start, end})` through `Readable.toWeb`.
  - `Content-Type` comes from the extension: `audio/mp4` for m4a, `audio/mpeg` for mp3, `image/svg+xml`, `image/png` and `image/jpeg`.
- Updater:
  - Each file streams to disk while its sha256 is computed. Memory doesn't grow with file size.
  - The download aborts with `Download too large: <path>` as soon as the received bytes exceed `file.size`.
  - Body read errors give `Could not reach content source`.
  - `mkdtemp` sits inside the try block.
  - These close the deferred Phase 1 minors for Task 5.

- [ ] **Step 1: Failing tests.**
  - `parseRange` cases: open-ended, suffix, out of bounds → invalid, and multi-range → treated as invalid.
  - A streamed download of 3 chunks hashes correctly.
  - The oversize stream aborts early, after the fake chunk count exceeds the size.
  - A body stream that errors mid-way → entry failed, old version intact.
- [ ] **Step 2:** Implement. **Step 3:** Commit `stream audio with range requests and stream downloads to disk`.

### Task 5: Audio engine and sound check

**Files:** Create `src/renderer/exam/audio/useAudio.ts`, `src/renderer/exam/audio/SoundCheck.tsx`. Modify `src/shared/settings.ts` (adds `audioVolume`). Test: `tests/renderer/audio.test.tsx`, with a fake `HTMLMediaElement`.

**Interfaces — Produces:**
- `useAudio({ src: string | null; mode: 'exam' | 'practice'; startAtMs: number; playing: boolean; volume: number; onProgress(ms): void; onEnded(): void; onError(): void })` returns `{ positionMs, durationMs, ready, seek(ms), toggle() }`.
  - `seek` and `toggle` do nothing in exam mode.
  - `onProgress` fires at most once per second.
  - When the src or `startAtMs` changes, it sets `currentTime` before playing.
- `SoundCheck({ volume, onVolume, onContinue })` is an English exam screen: "Put on your headphones", a "Play sound" test tone, a volume slider and "Continue". The test tone is generated with WebAudio (`OscillatorNode` 440 Hz, 1 s), so no file is needed.
- The volume slider is shared and saves through `api.settings.set({ audioVolume })`, debounced to 300 ms.

- [ ] **Step 1: Failing tests.**
  - Exam mode ignores seek.
  - Progress is throttled.
  - The `ended` event calls `onEnded`.
  - The `error` event calls `onError`.
  - Changing `startAtMs` seeks.
  - Volume is applied.
- [ ] **Step 2:** Implement. **Step 3:** Commit `add audio player and sound check`.

### Task 6: Listening exam and practice screens

**Files:** Modify `src/renderer/exam/ExamScreen.tsx`, `shell/TopBar.tsx`, `shell/InstructionStrip.tsx`, `shell/BottomNav.tsx`. Create `src/renderer/exam/listening/ListeningView.tsx`, `listening/PracticePlayer.tsx` and `listening/Transcript.tsx`. Test: `tests/renderer/listening.test.tsx`.

**Interfaces / behaviour:**
- **Layout:** Listening has no split pane. Questions take the full width, max 900 px, centred. The instruction strip reads "Part N  Listen and answer questions X–Y.".
- **Exam flow:**
  - Ready screen → SoundCheck → start.
  - The audio plays the session's `audio.partIndex` part from `positionMs`, and the questions view follows the playing part when it changes.
  - The student may switch parts manually. Audio keeps playing.
  - The top bar shows "Part N audio is playing" with a volume control. In review it shows a banner: "You have 2 minutes to check your answers."
  - Wire `audioProgress` and `audioEnded`. Paused overlay "Continue" resumes the audio at the saved position.
- **Audio error:** show an inline banner in the exam ("The audio for Part N could not be played. You can still answer the questions."). There is no crash and the timer continues.
- **Practice:** `PracticePlayer` bar above the questions with play/pause, −5/+5, a seek bar and the time.
  - Selecting a part loads its audio.
  - After "Check answers" the transcript for that part shows below the questions, using the passage rendering components without annotations.
- Reading screens are unchanged.

- [ ] **Step 1: Failing tests.**
  - Exam: no seek controls.
  - The banner appears when `finished`.
  - `audioEnded` moves the view to the next part.
  - An error shows the banner and answers still work.
  - Practice: the transcript is hidden before check and visible after.
- [ ] **Step 2:** Implement. **Step 3:** Commit `add listening exam and practice screens`.

### Task 7: Library, test detail, home and results for Listening

**Files:** Modify `screens/Home`, `screens/TestDetail`, `screens/Library`, `screens/Results`, `strings.ts`. Tests: update the existing renderer tests and add cases.

- Home: the Listening card is enabled and goes to `/library?section=listening`. The Library filters tests that have the section.
- TestDetail: when the test has both sections, a `Segmented` control picks "Reading" or "Listening". Parts are listed with their audio duration ("5:10"). Real exam is enabled when `isListeningExamEligible` returns true and shows "≈ 30 min + 2 min to check · 40 questions".
- Results and ResultsList show the section name, and the Listening band uses the listening table.

- [ ] **Step 1:** Failing tests for the filter, the section switch, the eligibility text and the results label. **Step 2:** Implement. **Step 3:** Commit `show listening tests across the app`.

### Task 8: Original sample Listening test

**Files:** Create `scripts/make-sample-audio.ts` (a macOS-only dev tool), `sample-content/tests/sample-academic-1/listening/script.json`, and the generated `listening/part1.m4a`–`part4.m4a`. Modify the sample `test.json` and `manifest.json`.

- Write 4 original parts in the IELTS pattern:
  - Part 1: a phone call booking something, with form completion.
  - Part 2: a monologue about a local facility, with mcq and map labelling (`diagram-label` with an original SVG map).
  - Part 3: a student discussion, with matching and mcq.
  - Part 4: an academic lecture, with note completion.
- Each part runs 3–5 minutes of speech. Questions are numbered 10/10/10/10, total 40.
- `script.json` has, per part, an ordered list of `{ voice, text }` lines. Voices are macOS: Daniel, Shelley (English (UK)), Reed (English (UK)), Karen and Moira.
- The script runs `say -v <voice> -o line.aiff` per line, adds 600 ms of silence between lines, concatenates and converts with `afconvert -f m4af -d aac -b 64000`, then writes `durationSec` back into test.json.
- The transcript blocks in test.json come from the same script.
- Every answer must appear in the spoken text in the right order, as in the real test. Give the first question of each part an example where natural.
- `npm run validate-content -- sample-content --write-hashes` and then validation passes.
- `tests/shared/sample.test.ts` also checks `isListeningExamEligible` and that every audio file exists.
- Commit `add a sample listening test`.

### Task 9: End-to-end tests and README

**Files:** `e2e/listening.spec.ts`, `README.md`.

- Guides: README how-to sections + `docs/guide.md` as step-by-step guides with annotated screenshots (highlight ring, arrow, step number injected as an overlay before capture in `scripts/take-screenshots.mts`), covering import, practice, exam, highlights/notes, results, settings, listening sound check and player.
- E2E:
  - Practice: open Listening part 1, play for 1 s (WebAudio and media are allowed in Electron), answer q1 and check, then the transcript is visible.
  - Exam resume: start the exam and pass the sound check. Wait until the saved `audio.positionMs` is greater than 2000 (poll the attempt file). Close and relaunch. Continue resumes, and after 1 s the saved position is ≥ the old position.
  - Missing audio: delete `part1.m4a` from the data dir copy, start an exam and check that the error banner shows.
- Launch Electron with `--autoplay-policy=no-user-gesture-required` in e2e only.
- README: Listening in the feature list, the roadmap updated, and in "Writing your own tests" how audio files and `durationSec` work. Every instruction section shows real screenshots: add listening shots (sound check, listening exam, practice player with transcript) to `scripts/take-screenshots.mjs` and run `npm run build && npm run screenshots`.
- Full check: typecheck, unit tests, lint, build and e2e (3 consecutive green runs). Commit `add listening e2e tests and docs`.
