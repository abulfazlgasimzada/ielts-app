# IELTS Practice

## Azərbaycanca

IELTS Reading hazırlığı üçün masaüstü proqramı (macOS və Windows). İmtahan ekranı real kompüter variantına bənzəyir: mətn və suallar yan-yana, işarələmə, qeydlər, taymer. İki rejim var: Practice (fasilə, yoxlama) və Real exam (60 dəqiqə, fasiləsiz). Testlər ayrıca GitHub deposundan yüklənir, internet olmadan da işləyir. Öz testlərinizi də yaza bilərsiniz.

Bu layihənin IELTS, British Council, IDP və ya Cambridge ilə heç bir əlaqəsi yoxdur.

![Ana səhifə](docs/screenshots/home.png)

## What it is

A desktop app for practising the IELTS Academic Reading test. It follows the look and behaviour of the computer-delivered exam: passage and questions side by side, highlighting, notes, a countdown timer, and all the usual question types. Results are scored and converted to a band estimate.

![The exam screen](docs/screenshots/exam.png)

There are two modes:

- Practice: pick passages, optional timer, pause anytime, check answers per passage.
- Real exam: three passages, 60 minutes, no pause, auto-submit.

![Choosing a mode on the test page](docs/screenshots/detail.png)

Before the clock starts you get a short ready screen with the rules for the mode you picked:

![Ready screen](docs/screenshots/ready.png)

Everything is stored locally. The app only uses the network to fetch test content.

Progress is saved continuously while you work, so after a crash or power loss you can lose at most a few seconds of exam time.

Phase 1 covers Reading. Listening and Writing come later (see Roadmap).

## Disclaimer

Bu layihənin IELTS, British Council, IDP və ya Cambridge ilə heç bir əlaqəsi yoxdur.

This project is not affiliated with IELTS, the British Council, IDP or Cambridge.

## Download & install

Installers will be published on the Releases page: coming in a later release. Until then, build from source (see below).

## Opening an unsigned app

The builds are not code-signed, so the OS will warn you the first time.

- macOS: right-click the app and choose Open, then confirm. Or open System Settings, go to Privacy & Security, and click "Open Anyway" next to the blocked app.
- Windows: when SmartScreen appears, click "More info", then "Run anyway".

## Test content

Tests are not bundled with the app, apart from one original sample in `sample-content/`. The app downloads them from a content repository described by a `manifest.json`.

![The library with the sample test installed](docs/screenshots/library.png)

To try the sample right away: open Kitabxana, click "Qovluqdan idxal et" and pick the `sample-content` folder from this repository.

- Updates: the Library screen checks the manifest and lists new or changed tests. Each file is verified against a hash before it is installed, so a bad download never replaces a good test.
- Default source: `github.com/wdest/ielts-content`.
- Changing the source: Settings has a content URL field. It must start with `https://` and point to a `manifest.json`. "Sıfırla" restores the default.
- Importing a folder: in the Library, "Qovluqdan idxal et" installs tests from a local folder laid out like `sample-content/`.

![Settings: content source, exam font size and colours](docs/screenshots/settings.png)

## Writing your own tests

The JSON format is described in [docs/content-format.md](docs/content-format.md). To check a content folder (manifest, tests, hashes):

```
npm run validate-content -- sample-content
```

## Building from source

You need Node 20 or newer.

```
npm install
npm run dev
```

If Electron fails to start because its binary is missing, run `node node_modules/electron/install.js` and try again.

Checks:

```
npm run typecheck
npm run lint
npm test                          # unit tests
npm run build && npm run test:e2e # end-to-end tests against the built app
```

## Roadmap

- Phase 2: Listening
- Phase 3: Writing, with feedback from your own free Gemini API key
- Phase 4: packaged installers and attempt history

## License

MIT, see [LICENSE](LICENSE).
