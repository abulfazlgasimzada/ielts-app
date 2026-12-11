<h1 align="center">IELTS Practice</h1>

<p align="center">
  A free desktop app for IELTS Reading, Listening and Writing practice,<br>
  with an exam screen that works like the computer-delivered test.
</p>

<p align="center">
  <a href="https://github.com/wdest/ielts-app/releases/latest"><img src="docs/buttons/download-macos.svg" alt="Download for macOS"></a>
  &nbsp;
  <a href="https://github.com/wdest/ielts-app/releases/latest"><img src="docs/buttons/download-windows.svg" alt="Download for Windows"></a>
</p>

<p align="center">
  <a href="#how-to-use"><img src="docs/buttons/user-guide.svg" alt="User guide"></a>
  &nbsp;
  <a href="docs/content-format.md"><img src="docs/buttons/write-tests.svg" alt="Write your own tests"></a>
</p>

<p align="center"><sub>Installers arrive with the first release. Until then, see <a href="#building-from-source">Building from source</a>.</sub></p>

![Home screen](docs/screenshots/home.png)

---

## Contents

1. [Azərbaycanca](#azərbaycanca)
2. [What it is](#what-it-is)
3. [Install](#install)
4. [How to use](#how-to-use)
5. [Test content](#test-content)
6. [Writing your own tests](#writing-your-own-tests)
7. [Building from source](#building-from-source)
8. [Roadmap](#roadmap)
9. [Disclaimer](#disclaimer)
10. [Author](#author)
11. [License](#license)

---

## Azərbaycanca

IELTS-ə hazırlaşanlar üçün pulsuz masaüstü proqram (macOS və Windows). İmtahan ekranı real kompüter variantı kimidir: mətn və suallar yan-yana, işarələmə, qeydlər, taymer. İki rejim var: Practice (fasilə, dərhal yoxlama) və Real exam (fasiləsiz, avtomatik təhvil). Testlər ayrıca GitHub deposundan yüklənir və internet olmadan da işləyir. Proqramın interfeysi ingiliscədir.

---

## What it is

A desktop app for practising the IELTS test. It follows the look and behaviour of the computer-delivered exam: passage and questions side by side, highlighting, notes, a countdown timer and all the usual question types. Answers are scored and converted to a band estimate.

![The exam screen](docs/screenshots/exam.png)

- **Practice mode:** pick the parts you want, use an optional timer, pause any time and check your answers with explanations.
- **Real exam mode:** the full section with the official timing, no pause and an automatic submit.
- **Saved as you go:** if the app closes or crashes, the test continues where you stopped. At most a few seconds of exam time are lost.
- **Private:** everything stays on your computer. The app only goes online to download test content.

Reading is ready. Listening and Writing are in progress (see [Roadmap](#roadmap)).

---

## Install

1. Download the installer for your system with the buttons at the top of this page.
2. Open it and move the app to Applications (macOS) or follow the setup (Windows).

The builds are not code-signed yet, so the first launch shows a warning:

- **macOS:** right-click the app and choose **Open**, then confirm. Or open **System Settings → Privacy & Security** and click **Open Anyway**.
- **Windows:** when SmartScreen appears, click **More info**, then **Run anyway**.

---

## How to use

### 1. Add tests

Open **Library**. Click **Check for updates** to download tests from the content repository, or **Import folder** to add tests from a folder on your computer. To try the app right away, import the `sample-content` folder from this repository.

![The library with the sample test installed](docs/screenshots/library.png)

### 2. Choose a mode

Open a test and pick **Practice** or **Real exam**.

![Choosing a mode on the test page](docs/screenshots/detail.png)

### 3. Start the test

The ready screen shows the rules for the mode you picked. Click **Start** when you are ready.

![Ready screen](docs/screenshots/ready.png)

### 4. Adjust the exam screen

In **Settings** you can change the exam font size and colours (for example yellow on black), and the content source.

![Settings](docs/screenshots/settings.png)

---

## Test content

Tests are not bundled with the app, apart from one original sample in `sample-content/`. The app downloads them from a content repository described by a `manifest.json`.

- **Updates:** Library checks the manifest and lists new or changed tests. Every file is checked against a hash before it is installed, so a bad download never replaces a good test.
- **Default source:** `github.com/wdest/ielts-content`.
- **Changing the source:** Settings has a content URL field. It must start with `https://` and point to a `manifest.json`. **Reset** restores the default.
- **Importing a folder:** **Import folder** installs tests from a local folder laid out like `sample-content/`.

---

## Writing your own tests

The format is described in [docs/content-format.md](docs/content-format.md). Check a content folder (manifest, tests, hashes) with:

```
npm run validate-content -- sample-content
```

---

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
npm run build && npm run screenshots # refresh the screenshots in this README
```

---

## Roadmap

- [x] Phase 1: Reading
- [ ] Phase 2: Listening
- [ ] Phase 3: Writing, with feedback from your own free Gemini API key
- [ ] Phase 4: installers, attempt history and a full Listening → Reading → Writing exam

---

## Disclaimer

This project is not affiliated with IELTS, the British Council, IDP or Cambridge.

Bu layihənin IELTS, British Council, IDP və ya Cambridge ilə heç bir əlaqəsi yoxdur.

---

## Author

Made by **desttex**.

<p>
  <a href="https://desttex.me"><img src="docs/buttons/portfolio.svg" alt="Portfolio: desttex.me"></a>
  &nbsp;
  <a href="https://instagram.com/desttex.me"><img src="docs/buttons/instagram.svg" alt="Instagram: @desttex.me"></a>
</p>

---

## License

MIT, see [LICENSE](LICENSE).
