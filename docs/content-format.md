# Content format

Tests are plain JSON files published in a separate content repository. The app downloads
`manifest.json`, then every file the manifest lists. This page describes the format
(`formatVersion: 1`).

## Folder layout

```
manifest.json
tests/
  <test-id>/
    test.json
    images/
      diagram.png
```

`<test-id>` uses lowercase letters, digits and hyphens only (`^[a-z0-9-]+$`) and must match the
`id` inside `test.json`.

Paths in the manifest's `files` are relative to the content root (`tests/<id>/test.json`). Image
`src` values in `test.json` are relative to the test folder (`images/map.png`). Paths must not be empty, start with `/` or `\`, contain a drive letter, a `..`
segment or a backslash.

## Importing without a manifest

**Import folder** also accepts a folder without `manifest.json`. It can be a single test folder
(`test.json` plus the files it references), or a folder whose subfolders (or `tests/*`) each contain
a `test.json`. The app checks the test, verifies every referenced file exists, computes the hashes
itself and installs it. Importing the same test id again replaces it. Problems are listed in plain
English, for example `Missing file: images/map.png`.

## manifest.json

```json
{
  "formatVersion": 1,
  "tests": [
    {
      "id": "sample-academic-1",
      "title": "Sample Academic 1",
      "kind": "academic",
      "sections": ["reading"],
      "version": 1,
      "files": [
        { "path": "tests/sample-academic-1/test.json", "sha256": "<64 hex chars>", "size": 1234 }
      ]
    }
  ]
}
```

Raise `version` when you change a test so installed copies update. Do not fill in `files` by
hand, see "Publishing".

## test.json

```json
{
  "formatVersion": 1,
  "id": "sample-academic-1",
  "title": "Sample Academic 1",
  "kind": "academic",
  "reading": { "passages": [ { "id": "p1", "title": "...", "blocks": [], "groups": [] } ] }
}
```

`kind` is `academic` or `general`. Unknown keys are rejected. A `formatVersion` above 1 is
reported as "This test needs a newer app version".

Question numbers must be unique within a section (reading and listening are numbered
independently). A section counts as a full exam only when its numbers are exactly 1 to 40; for
listening it must also have exactly 4 parts.

### Passage blocks

```json
{ "id": "b1", "type": "paragraph", "label": "A", "text": "Paragraph text." }
{ "id": "b2", "type": "heading", "text": "A heading" }
{ "id": "b3", "type": "image", "src": "images/map.png", "alt": "Map of the town" }
```

`label` is optional (the paragraph letter shown in the margin).

### Question groups

Every group has `id`, `type` and `instructions`. Explanations are optional everywhere.

**mcq-single**

```json
{ "id": "g1", "type": "mcq-single", "instructions": "Choose the correct letter.",
  "questions": [ { "number": 1, "prompt": "Question?",
    "options": [ { "key": "A", "text": "One" }, { "key": "B", "text": "Two" } ],
    "answer": "A" } ] }
```

**mcq-multi** (one prompt, several answers; `answer` has one key per number)

```json
{ "id": "g2", "type": "mcq-multi", "instructions": "Choose TWO letters.",
  "numbers": [2, 3], "prompt": "Which two ...?",
  "options": [ { "key": "A", "text": "a" }, { "key": "B", "text": "b" }, { "key": "C", "text": "c" } ],
  "answer": ["A", "C"] }
```

**tfng** (answers `TRUE`, `FALSE`, `NOT GIVEN`) and **ynng** (answers `YES`, `NO`, `NOT GIVEN`)

```json
{ "id": "g3", "type": "tfng", "instructions": "Do the statements agree with the passage?",
  "questions": [ { "number": 4, "statement": "The river is long.", "answer": "NOT GIVEN" } ] }
```

**matching**

```json
{ "id": "g4", "type": "matching", "instructions": "Match each statement with a paragraph.",
  "optionsTitle": "Paragraphs", "allowReuse": false,
  "options": [ { "key": "A", "text": "Paragraph A" }, { "key": "B", "text": "Paragraph B" } ],
  "questions": [ { "number": 5, "prompt": "a mention of rain", "answer": "B" } ] }
```

**gap-fill** (gaps are `{{n}}` placeholders; `layout` is `text` with `lines`, or `table` with
`table` rows of cells)

```json
{ "id": "g5", "type": "gap-fill", "instructions": "Complete the notes.",
  "title": "Notes", "wordLimit": { "maxWords": 2, "allowNumber": true }, "layout": "text",
  "lines": [ "The {{6}} opens at {{7}}." ],
  "answers": { "6": ["museum", "the museum"], "7": ["9 am", "9"] } }
```

Each placeholder needs an entry in `answers` and the other way round. Every entry lists the
accepted answers. An optional word goes in brackets: `"(the) river"` accepts both "river" and
"the river". `explanations` is a map from number to text.

**word-bank** (answers are option keys)

```json
{ "id": "g6", "type": "word-bank", "instructions": "Choose words from the box.",
  "options": [ { "key": "A", "text": "bridge" }, { "key": "B", "text": "tunnel" } ],
  "lines": [ "They built a {{8}}." ], "answers": { "8": "A" } }
```

**short-answer**

```json
{ "id": "g7", "type": "short-answer", "instructions": "Answer the questions.",
  "wordLimit": { "maxWords": 3, "allowNumber": false },
  "questions": [ { "number": 9, "prompt": "Who built it?", "answer": ["the Romans", "Romans"] } ] }
```

**diagram-label** (`x` and `y` are percentages, 0 to 100, of the image size)

```json
{ "id": "g8", "type": "diagram-label", "instructions": "Label the diagram.",
  "wordLimit": { "maxWords": 1, "allowNumber": false },
  "image": { "src": "images/engine.png", "alt": "Engine" },
  "labels": [ { "number": 10, "x": 42.5, "y": 18, "answer": ["valve"] } ] }
```

### Word limits

`wordLimit.maxWords` is the most words an answer may have. `allowNumber` says whether a number
counts as an allowed answer. Both are shown in the instructions and used when checking.

## Listening

Add a `listening` object next to `reading`. Each part has an audio file, an optional transcript
and question groups (the same group types as in reading).

```json
"listening": {
  "parts": [
    {
      "id": "l1",
      "title": "Part 1",
      "audio": { "src": "audio/part1.m4a", "durationSec": 410 },
      "transcript": [
        { "id": "t1", "type": "paragraph", "label": "Clerk", "text": "Good morning, library." }
      ],
      "groups": [
        {
          "id": "g1",
          "type": "gap-fill",
          "instructions": "Write ONE WORD for each answer.",
          "wordLimit": { "maxWords": 1, "allowNumber": false },
          "layout": "text",
          "lines": ["The library opens at {{1}}."],
          "answers": { "1": ["nine"] }
        }
      ]
    }
  ]
}
```

`audio.src` is relative to the test folder and must be an `.m4a` or `.mp3` file listed in the
manifest `files`. The `transcript` uses the same blocks as passages and is shown after the
student checks their answers.

`durationSec` (above 0) sets the exam timer: the time limit is the sum of all part durations
plus 2 minutes at the end to review answers. The timer runs during the audio and the review.

The sample test generates its audio with `npm run sample-audio` (macOS only): it reads
`listening/script.json`, speaks every line with the system voices, writes `part1.m4a` to
`part4.m4a` and updates `durationSec` in `test.json`. For your own tests, record or export the
audio yourself, then run `validate-content --write-hashes` so the files are listed.

## Writing

Add a `writing` object with one or two tasks. A task has a `prompt` (the same blocks as
passages), an optional `sampleAnswer` and `minWords`.

```json
"writing": {
  "tasks": [
    {
      "id": "w1",
      "number": 1,
      "title": "Writing Task 1",
      "minWords": 150,
      "prompt": [
        { "id": "p1", "type": "paragraph", "text": "Summarise the information in the chart." },
        { "id": "p2", "type": "image", "src": "images/chart.png", "alt": "Bar chart" }
      ]
    },
    {
      "id": "w2",
      "number": 2,
      "title": "Writing Task 2",
      "minWords": 250,
      "prompt": [{ "id": "p3", "type": "paragraph", "text": "Discuss both views." }]
    }
  ]
}
```

Rules: `number` is 1 or 2 and unique; `minWords` is 150 for Task 1 and 250 for Task 2; an
Academic Task 1 needs exactly one image. Writing images must be `.png`, `.jpg` or `.jpeg`
(SVG is not accepted, because Gemini cannot read it) and must be listed in the manifest
`files`. The full 60-minute exam needs both tasks.

## Publishing

1. Add or edit files under `tests/<id>/`, and list the test in `manifest.json` (leave `files`
   as `[]` for a new test).
2. Compute hashes and sizes: `npm run validate-content -- <content folder> --write-hashes`.
   This rewrites `files` for every test from the files on disk.
3. Check everything: `npm run validate-content -- <content folder>`. It exits with code 1 if
   anything is wrong.
4. Commit and push the content repository.
