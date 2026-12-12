# Making a test with an AI assistant

This page is a ready-made brief. Copy everything from "Brief for the assistant" to the end and
paste it into Gemini (or another assistant), then give it the material for one test. It answers
with a `test.json` file that Bandwise can import.

> Use only material you are allowed to use. Tests you make from a book you bought are for your
> own practice on your own computer: import them with **Library → Import folder** and do not
> upload them to a content repository or share them.

## What you do

1. Make a folder for the test, for example `Documents/Bandwise tests/my-test-1`.
2. Paste the brief below into the assistant, then give it the passages, questions, answer key,
   transcripts and writing tasks for **one** test.
3. Save its answer as `test.json` in the folder (Notepad: *Save as type* → *All files*,
   *Encoding* → *UTF-8*).
4. Put the pictures in `images/` and the audio in `audio/` inside the folder, with exactly the
   file names the assistant used (`images/map.png`, `audio/part1.mp3` ...).
5. In Bandwise: **Library → Import folder** → choose the folder. If something is wrong, the app
   says which line and why; paste that message back to the assistant and ask it to fix the JSON.

```
my-test-1/
  test.json
  images/   map.png, chart.png ...
  audio/    part1.mp3, part2.mp3, part3.mp3, part4.mp3
```

---

## Brief for the assistant

You convert IELTS practice material into one JSON file for the Bandwise app. Follow these rules
exactly. Answer with the JSON in one code block (no comments, no trailing commas), followed by
one line listing the files the user must add.

### Top level

```json
{
  "formatVersion": 1,
  "id": "my-test-1",
  "title": "My Test 1",
  "kind": "academic",
  "reading": { "passages": [] },
  "listening": { "parts": [] },
  "writing": { "tasks": [] }
}
```

- `id`: lowercase letters, digits and hyphens only. `kind`: `academic` or `general`.
- Leave out a section (`reading`, `listening`, `writing`) if the material has none. Do not add
  any other keys anywhere: unknown keys are rejected.
- Every object that has an `id` needs one that is unique inside its list (`p1`, `g1`, `b1` ...).

### Numbering

- Reading questions are numbered 1 to 40 across all passages (usually 13 + 13 + 14).
- Listening questions are numbered 1 to 40 across 4 parts (usually 10 per part).
- Every number appears exactly once in its section. Keep the numbers of the original.

### Reading

```json
"reading": {
  "passages": [
    {
      "id": "p1",
      "title": "Passage title",
      "blocks": [
        { "id": "b1", "type": "heading", "text": "Optional subheading" },
        { "id": "b2", "type": "paragraph", "label": "A", "text": "First paragraph..." },
        { "id": "b3", "type": "image", "src": "images/figure.png", "alt": "What the picture shows" }
      ],
      "groups": []
    }
  ]
}
```

- One `paragraph` block per paragraph. Use `label` only when the paragraphs are lettered (A, B, C).
- `groups` holds the question groups for that passage (see "Question groups").

### Listening

```json
"listening": {
  "parts": [
    {
      "id": "l1",
      "title": "Part 1",
      "audio": { "src": "audio/part1.mp3", "durationSec": 300 },
      "transcript": [
        { "id": "t1", "type": "paragraph", "label": "Woman", "text": "Good morning..." },
        { "id": "t2", "type": "paragraph", "label": "Man", "text": "Hello, I'm calling about..." }
      ],
      "groups": []
    }
  ]
}
```

- Exactly 4 parts for a full test. `audio.src` ends in `.mp3` or `.m4a`.
- `durationSec`: the length of the audio in whole seconds (if unknown, write 300; the user will
  correct it).
- `transcript`: one paragraph per speaker turn, `label` = the speaker's name or role.

### Writing

```json
"writing": {
  "tasks": [
    {
      "id": "w1",
      "number": 1,
      "title": "Writing Task 1",
      "minWords": 150,
      "prompt": [
        { "id": "w1p1", "type": "paragraph", "text": "You should spend about 20 minutes on this task." },
        { "id": "w1p2", "type": "paragraph", "text": "The chart below shows ..." },
        { "id": "w1p3", "type": "image", "src": "images/task1.png", "alt": "Bar chart of ..." },
        { "id": "w1p4", "type": "paragraph", "text": "Write at least 150 words." }
      ],
      "sampleAnswer": [
        { "id": "w1s1", "type": "paragraph", "text": "Optional model answer..." }
      ]
    },
    {
      "id": "w2",
      "number": 2,
      "title": "Writing Task 2",
      "minWords": 250,
      "prompt": [
        { "id": "w2p1", "type": "paragraph", "text": "You should spend about 40 minutes on this task." },
        { "id": "w2p2", "type": "paragraph", "text": "Write about the following topic: ..." },
        { "id": "w2p3", "type": "paragraph", "text": "Write at least 250 words." }
      ]
    }
  ]
}
```

- Task 1 `minWords` is 150, Task 2 is 250. Academic Task 1 has exactly one `image` block, and the
  image must be `.png` or `.jpg`. General Training Task 1 (a letter) has no image.
- `sampleAnswer` is optional.

### Question groups

Every group has `id`, `type` and `instructions` (the instruction text as printed, for example
"Choose the correct letter, A, B, C or D."). `explanation` / `explanations` are optional.

**One answer from options** (`mcq-single`)

```json
{ "id": "g1", "type": "mcq-single", "instructions": "Choose the correct letter, A, B, C or D.",
  "questions": [
    { "number": 1, "prompt": "What is the writer's main point?",
      "options": [ { "key": "A", "text": "..." }, { "key": "B", "text": "..." },
                   { "key": "C", "text": "..." }, { "key": "D", "text": "..." } ],
      "answer": "B", "explanation": "Optional." } ] }
```

**Several answers from one list** (`mcq-multi`, e.g. "Choose TWO letters")

```json
{ "id": "g2", "type": "mcq-multi", "instructions": "Choose TWO letters, A-E.",
  "numbers": [2, 3], "prompt": "Which TWO things does the speaker mention?",
  "options": [ { "key": "A", "text": "..." }, { "key": "B", "text": "..." }, { "key": "C", "text": "..." },
               { "key": "D", "text": "..." }, { "key": "E", "text": "..." } ],
  "answer": ["A", "D"] }
```

`numbers` and `answer` have the same length; the answers may be given in any order.

**TRUE / FALSE / NOT GIVEN** (`tfng`) and **YES / NO / NOT GIVEN** (`ynng`)

```json
{ "id": "g3", "type": "tfng", "instructions": "Do the following statements agree with the information given in Reading Passage 1?",
  "questions": [ { "number": 4, "statement": "...", "answer": "NOT GIVEN" } ] }
```

Answers are exactly `TRUE`, `FALSE`, `NOT GIVEN` (tfng) or `YES`, `NO`, `NOT GIVEN` (ynng).

**Matching** (headings, information to paragraphs, features, sentence endings)

```json
{ "id": "g4", "type": "matching", "instructions": "Which paragraph contains the following information?",
  "optionsTitle": "Paragraphs", "allowReuse": true,
  "options": [ { "key": "A", "text": "Paragraph A" }, { "key": "B", "text": "Paragraph B" } ],
  "questions": [ { "number": 5, "prompt": "a reference to ...", "answer": "B" } ] }
```

- Headings: options are `i`, `ii`, `iii` ... with the heading text; questions are "Paragraph A" ...
- `allowReuse` is true when the instructions say "You may use any letter more than once".

**Gap fill: sentences, notes, summary, form, flow chart** (`gap-fill`, `layout: "text"`)

```json
{ "id": "g5", "type": "gap-fill", "instructions": "Complete the notes below. Write NO MORE THAN TWO WORDS AND/OR A NUMBER for each answer.",
  "title": "Notes on ...", "wordLimit": { "maxWords": 2, "allowNumber": true },
  "layout": "text",
  "lines": [ "The museum opens at {{6}}.", "Tickets cost £{{7}} for students." ],
  "answers": { "6": ["9 am", "9", "nine am"], "7": ["4.50"] } }
```

- Each gap is `{{number}}` inside a line. One string per printed line.
- `answers` has one entry per gap, each a list of every accepted spelling. Put optional words in
  brackets: `"(the) river"` accepts "river" and "the river".
- `wordLimit`: "ONE WORD ONLY" → `{ "maxWords": 1, "allowNumber": false }`;
  "ONE WORD AND/OR A NUMBER" → `{ "maxWords": 1, "allowNumber": true }`;
  "NO MORE THAN THREE WORDS" → `{ "maxWords": 3, "allowNumber": false }`.

**Gap fill in a table** (`gap-fill`, `layout: "table"`)

```json
{ "id": "g6", "type": "gap-fill", "instructions": "Complete the table below. Write ONE WORD ONLY for each answer.",
  "wordLimit": { "maxWords": 1, "allowNumber": false },
  "layout": "table",
  "table": [
    ["Name", "Age", "Hobby"],
    ["Anna", "12", "{{8}}"],
    ["{{9}}", "15", "chess"]
  ],
  "answers": { "8": ["swimming"], "9": ["Tom"] } }
```

`table` is a list of rows; each row is a list of cell texts. The first row is the header.

**Summary with a box of words** (`word-bank`)

```json
{ "id": "g7", "type": "word-bank", "instructions": "Complete the summary using the list of words, A-H, below.",
  "options": [ { "key": "A", "text": "bridge" }, { "key": "B", "text": "tunnel" } ],
  "lines": [ "Engineers decided to build a {{10}} instead." ],
  "answers": { "10": "A" } }
```

Here each answer is one option key, not a list.

**Short answers** (`short-answer`)

```json
{ "id": "g8", "type": "short-answer", "instructions": "Answer the questions below. Write NO MORE THAN THREE WORDS for each answer.",
  "wordLimit": { "maxWords": 3, "allowNumber": false },
  "questions": [ { "number": 11, "prompt": "Who designed the building?", "answer": ["the architects", "architects"] } ] }
```

**Label a map, plan or diagram** (`diagram-label`)

```json
{ "id": "g9", "type": "diagram-label", "instructions": "Label the map below. Write ONE WORD ONLY for each answer.",
  "wordLimit": { "maxWords": 1, "allowNumber": false },
  "image": { "src": "images/map.png", "alt": "Map of the park" },
  "labels": [ { "number": 12, "x": 42.5, "y": 18, "answer": ["cafe", "café"] } ] }
```

- `x` and `y` are where the answer box sits on the picture, in percent from the left and from the
  top (0 to 100). Estimate them from the picture.
- When a map question gives letters to choose from (A-H) instead of words, use `matching` with
  the letters as options.

### Final check before you answer

- Numbers 1-40 appear exactly once per section, in the right groups.
- Every `{{n}}` has an entry in `answers`, and every `answers` key has a `{{n}}`.
- Every option `key` used in an answer exists in that group's `options`.
- File names in `src` are short, lowercase, without spaces, and listed for the user at the end
  of your answer as "Files to add: images/map.png, audio/part1.mp3 ...".
