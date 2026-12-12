<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero-dark.svg">
    <img src="docs/readme/hero.svg" alt="Bandwise: free IELTS practice for Reading, Listening and Writing" width="900">
  </picture>
</p>

<p align="center"><em>by desttex</em></p>

<p align="center">
  <a href="https://github.com/abulfazlgasimzada/ielts-app/releases/latest"><img src="docs/buttons/download-macos.svg" alt="Download for macOS"></a>
  &nbsp;
  <a href="https://github.com/abulfazlgasimzada/ielts-app/releases/latest"><img src="docs/buttons/download-windows.svg" alt="Download for Windows"></a>
</p>

<p align="center">
  <a href="https://bandwise.desttex.me"><img src="docs/buttons/website.svg" alt="Website: bandwise.desttex.me"></a>
  &nbsp;
  <a href="#how-to-use"><img src="docs/buttons/user-guide.svg" alt="User guide"></a>
  &nbsp;
  <a href="docs/content-format.md"><img src="docs/buttons/write-tests.svg" alt="Write your own tests"></a>
  &nbsp;
  <a href="#troubleshooting"><img src="docs/buttons/troubleshooting.svg" alt="Troubleshooting"></a>
</p>

![Home screen](docs/screenshots/home.png)

<p align="center"><img src="docs/readme/divider.svg" alt="" width="540"></p>

## Contents

1. [What it is](#what-it-is)
2. [Install](#install)
3. [Troubleshooting](#troubleshooting)
4. [How to use](#how-to-use)
5. [Writing feedback (Gemini)](#writing-feedback-gemini)
6. [Test content](#test-content)
7. [Writing your own tests](#writing-your-own-tests)
8. [Building from source](#building-from-source)
9. [Roadmap](#roadmap)
10. [Disclaimer](#disclaimer)
11. [Author](#author)
12. [License](#license)

<p align="center"><img src="docs/readme/divider.svg" alt="" width="540"></p>

## What it is

A desktop app for practising the IELTS test. It follows the look and behaviour of the computer-delivered exam: passage and questions side by side, highlighting, notes, a countdown timer and all the usual question types. Answers are scored and converted to a band estimate.

<table>
  <tr>
    <td width="25%" valign="top">
      <img src="docs/readme/icons/timer.svg" alt="" width="36" height="36"><br>
      <b>Practice or real exam</b><br>
      <sub>Pause and check answers as you go, or sit the full section with official timing and auto submit.</sub>
    </td>
    <td width="25%" valign="top">
      <img src="docs/readme/icons/book.svg" alt="" width="36" height="36"><br>
      <b>Reading and Listening</b><br>
      <sub>All the usual question types, highlights, notes and a sound check before the audio starts.</sub>
    </td>
    <td width="25%" valign="top">
      <img src="docs/readme/icons/pen.svg" alt="" width="36" height="36"><br>
      <b>Writing with feedback</b><br>
      <sub>Task 1 and Task 2 editor with a word count. Optional band estimate with your own free Gemini key.</sub>
    </td>
    <td width="25%" valign="top">
      <img src="docs/readme/icons/headphones.svg" alt="" width="36" height="36"><br>
      <b>Listening player</b><br>
      <sub>One audio file per part, volume in the top bar and a transcript after you check your answers.</sub>
    </td>
  </tr>
  <tr>
    <td width="25%" valign="top">
      <img src="docs/readme/icons/chart.svg" alt="" width="36" height="36"><br>
      <b>History</b><br>
      <sub>A band chart over time, a list of attempts and a Review mistakes list.</sub>
    </td>
    <td width="25%" valign="top">
      <img src="docs/readme/icons/layers.svg" alt="" width="36" height="36"><br>
      <b>Full exam</b><br>
      <sub>Listening, Reading and Writing in one sitting with an estimated overall band (no Speaking).</sub>
    </td>
    <td width="25%" valign="top">
      <img src="docs/readme/icons/save.svg" alt="" width="36" height="36"><br>
      <b>Saved as you go</b><br>
      <sub>If the app closes, the test continues where you stopped.</sub>
    </td>
    <td width="25%" valign="top">
      <img src="docs/readme/icons/lock.svg" alt="" width="36" height="36"><br>
      <b>Private</b><br>
      <sub>Everything stays on your computer. Writing goes to Google only when you press Grade.</sub>
    </td>
  </tr>
</table>

More on the Gemini part under [Writing feedback](#writing-feedback-gemini).

![The exam screen](docs/screenshots/exam.png)

<p align="center"><img src="docs/readme/demo.gif" alt="Short demo: open a test, answer, highlight, check answers and see the result" width="720"></p>

All planned parts are ready: Reading, Listening, Writing, History and the full exam (see [Roadmap](#roadmap)).

<p align="center"><img src="docs/readme/divider.svg" alt="" width="540"></p>

## Install

Download the installer from the [latest release](https://github.com/abulfazlgasimzada/ielts-app/releases/latest) (the buttons at the top lead there too): `Bandwise-<version>-mac.dmg` for macOS or `Bandwise-<version>-windows-setup.exe` for Windows.

- **macOS:** 13 Ventura or newer, Apple Silicon or Intel.
- **Windows:** Windows 10 or 11, 64-bit.

The builds are not code-signed yet, so the first launch shows a warning. That is expected; the steps below get past it. If something else goes wrong, see [Troubleshooting](#troubleshooting).

**macOS**

1. Open the `.dmg` and drag **Bandwise** to **Applications**, then eject the disk image.
2. Open **Bandwise** from Applications. macOS shows **“Bandwise” Not Opened**; click **Done**.
3. Open **System Settings → Privacy & Security**, scroll down to the message about Bandwise and click **Open Anyway**. Confirm with your password. From then on the app opens normally.

**Windows**

1. Run the `Bandwise-<version>-windows-setup.exe` file. If the browser blocks the download, choose **Keep**.
2. When SmartScreen appears, click **More info**, then **Run anyway**.
3. Follow the setup and start the app from the desktop shortcut.

<p align="center"><img src="docs/readme/divider.svg" alt="" width="540"></p>

## Troubleshooting

The pictures below are illustrations of the system dialogs, not real screenshots. Your version of macOS or Windows may word things a little differently. Click a problem to open its steps.

### macOS

<details>
<summary>“Bandwise” Not Opened: Apple could not verify “Bandwise” is free of malware that may harm your Mac or compromise your privacy</summary>

This is the normal first-launch warning for an app that is not notarized. It also shows when you open the app straight from the disk image window.

1. Click **Done**. Do not click Move to Trash.
2. Drag **Bandwise** from the disk image to **Applications** first (and eject the disk image), then open it from Applications.
3. Open **System Settings → Privacy & Security**, scroll down to the message about Bandwise and click **Open Anyway**.
4. Enter your password, then open the app again.

Or, instead of steps 3 and 4, open **Terminal**, paste `xattr -cr /Applications/Bandwise.app`, press Enter and open the app again.

<p align="center"><img src="docs/readme/install/mac-cannot-verify.svg" alt="Illustration of the macOS dialog with the Done button marked" width="520"><br><sub>Illustration, not a real screenshot.</sub></p>

<p align="center"><img src="docs/readme/install/mac-open-anyway.svg" alt="Illustration of Privacy and Security with the Open Anyway button marked" width="520"><br><sub>Illustration, not a real screenshot.</sub></p>

</details>

<details>
<summary>There is no “Open Anyway” button</summary>

The button only appears after you have tried to open the app.

1. Open **Bandwise** from Applications once and click **Done** on the warning.
2. Go to **System Settings → Privacy & Security** right away and scroll down.
3. **Open Anyway** shows for about an hour after that attempt. If it is gone, open the app again to bring it back.

</details>

<details>
<summary>“Bandwise” is damaged and can't be opened. You should move it to the Trash</summary>

The app is not damaged. macOS has marked it as downloaded from the internet.

1. Open **Terminal** (Applications → Utilities).
2. Paste this line and press Enter:

   ```
   xattr -cr /Applications/Bandwise.app
   ```

3. Open the app again.

It only removes the "downloaded from the internet" mark from the app. Nothing else changes.

<p align="center"><img src="docs/readme/install/mac-terminal.svg" alt="Illustration of Terminal with the command marked" width="520"><br><sub>Illustration, not a real screenshot.</sub></p>

</details>

<details>
<summary>Settings are lost, or the app can't update itself</summary>

This happens when the app runs straight from the disk image or the Downloads folder.

1. Quit Bandwise (**Cmd+Q**).
2. Open the `.dmg` and drag **Bandwise** to **Applications**.
3. Eject the disk image (right-click it in Finder, then **Eject**).
4. Start Bandwise from Applications.

</details>

<details>
<summary>An item named “Bandwise” already exists, or “Bandwise” is in use</summary>

You are replacing an older version while it is still running.

1. Quit Bandwise with **Cmd+Q**. Closing the window is not enough.
2. If it still seems to run, open **Activity Monitor**, select Bandwise and click the stop button.
3. Drag the new **Bandwise** to **Applications** and choose **Replace**.

</details>

<details>
<summary>“Bandwise” requires a newer version of macOS</summary>

Bandwise needs **macOS 13 Ventura** or newer (Apple Silicon or Intel). Older systems can't run the app. Check yours under **Apple menu → About This Mac**.

</details>

<details>
<summary>There is no sound in Listening</summary>

1. Open **System Settings → Sound** and check that the right output device is selected and the volume is up.
2. Make sure the Mac is not muted and headphones or Bluetooth speakers are connected.
3. In the app, run the **sound check** at the start of the exam and move the **Volume** slider.
4. Quit Bandwise (**Cmd+Q**) and open it again if the device changed while it was running.

</details>

### Windows

<details>
<summary>Bandwise-…-windows-setup.exe isn't commonly downloaded (Edge) or is an uncommon file (Chrome)</summary>

The browser blocks files it has not seen often. The file is safe if you got it from the release page.

1. Open the downloads list of the browser.
2. Click **Keep** next to the file. In Edge, open the **…** menu next to it if you don't see it.
3. If asked again, click **Keep anyway** (in Chrome: **Show more**, then **Keep anyway**).

<p align="center"><img src="docs/readme/install/windows-keep-download.svg" alt="Illustration of the browser download warning with Keep and Keep anyway marked" width="620"><br><sub>Illustration, not a real screenshot.</sub></p>

</details>

<details>
<summary>Windows protected your PC</summary>

This is SmartScreen, which warns about apps that are not signed yet.

1. Click **More info**.
2. Click **Run anyway**.
3. Follow the setup.

<p align="center"><img src="docs/readme/install/windows-smartscreen.svg" alt="Illustration of the SmartScreen dialog with More info and Run anyway marked" width="620"><br><sub>Illustration, not a real screenshot.</sub></p>

</details>

<details>
<summary>There is no “Run anyway” button</summary>

1. Close the dialog. Right-click the `.exe` file and choose **Properties**.
2. At the bottom of the **General** tab tick **Unblock**, then click **OK**.
3. Run the file again.

If there is no **Unblock** box, or the button is still missing on a school or work PC, an administrator has blocked unsigned apps. Ask them to allow it, or use a personal computer.

</details>

<details>
<summary>The file disappeared after downloading, or Windows Security removed a threat</summary>

Antivirus programs sometimes flag unsigned apps by mistake.

1. Open **Windows Security → Virus & threat protection → Protection history**.
2. Find the Bandwise entry, open it and choose **Actions → Allow on device**.
3. Download the installer again from the [release page](https://github.com/abulfazlgasimzada/ielts-app/releases/latest) and run it.

If you use another antivirus, add the installer to its exceptions list.

</details>

<details>
<summary>Setup says Bandwise is running and can't continue</summary>

1. Close Bandwise. Look for its icon in the system tray (the arrow near the clock) and quit it there.
2. If setup still complains, press **Ctrl+Shift+Esc** to open Task Manager, select **Bandwise** and click **End task**.
3. Click **Retry** in setup.

</details>

<details>
<summary>This app can't run on your PC</summary>

The installer is 64-bit for **Windows 10 or 11 on x64**. It does not run on 32-bit Windows, on Windows 7 or 8, or on ARM versions of Windows. Check **Settings → System → About**.

</details>

<details>
<summary>How do I uninstall Bandwise?</summary>

1. Open **Settings → Apps → Installed apps**.
2. Find **Bandwise**, open its menu and click **Uninstall**.

</details>

### Both systems

<details>
<summary>Tests don't download</summary>

1. Check that the computer is online. Open any website to be sure.
2. Click **Check for updates** in **Library** again. A short network error often goes away on the second try.
3. If a firewall, VPN or school or work proxy is in the way, allow Bandwise or try another network.
4. Check that **Content address** in **Settings** is the default. **Reset** restores it.

Tests you already downloaded keep working without internet.

</details>

<p align="center"><img src="docs/readme/divider.svg" alt="" width="540"></p>

## How to use

Short version below. The [full user guide](docs/guide.md) covers every screen. In the screenshots the orange ring shows the button to use, and the number in the circle is the step it belongs to.

### 1. Add tests

1. Open **Library** and click **Check for updates** to download tests from the content repository.
2. Or click **Import folder** and choose a folder laid out like `sample-content/`. To try the app right away, pick the `sample-content` folder of this repository.

![Empty library with the two buttons marked](docs/screenshots/library-empty.png)

3. The test now appears in the library. Click it to open it.

![The library with the sample test installed](docs/screenshots/library.png)

### 2. Reading practice

1. Choose the section, **Reading**.
2. Choose the mode, **Practice**.
3. Click **Start**.

![Choosing section and mode on the test page](docs/screenshots/detail.png)

4. The ready screen shows the rules of the mode. Click **Start test**.

![Ready screen](docs/screenshots/ready.png)

5. Type your answer in the field of a question.
6. Click a question number in the bottom bar to jump to it.
7. Click **Check answers** to check the current part. Wrong answers show the correct one with an explanation. Click **Finish** when you are done.

![Reading practice](docs/screenshots/exam.png)

### 3. Highlights and notes

1. Select words in the passage.
2. Click **Highlight** to mark them.
3. Click **Notes** to attach a note.
4. Type the note and click **Save**. The notes of a passage are listed under the **Notes** button.

![Highlight and Notes menu](docs/screenshots/highlight-menu.png)

### 4. Results

When you finish a test the result opens. Older results are under **Results** in the left menu.

1. Your band estimate.
2. The score of each passage or part.
3. **Mistakes only** hides the questions you got right.
4. **Explanation** shows why an answer is right.

![Results page](docs/screenshots/results.png)

### 5. Reading real exam

Choose **Real exam** instead of **Practice** in step 2 above.

1. The time left is shown at the top.
2. Tick **Review** to mark a question you want to come back to.
3. Click the check mark at the bottom right to hand in.
4. Confirm with **Submit**. The test is also submitted automatically when the time is up.

![Reading exam](docs/screenshots/exam-real.png)

### 6. Listening sound check

Every Listening exam starts with a sound check.

1. Click **Play sound** to hear a test tone.
2. Move the **Volume** slider until it is comfortable.
3. Click **Continue**. The audio of Part 1 starts.

![Sound check](docs/screenshots/listening-soundcheck.png)

### 7. Listening real exam

1. The top bar shows which part is playing. The audio plays once and cannot be paused.
2. You can change the volume at any time with the slider next to it.

If the app closes during the audio, the exam continues from the saved position.

![Listening exam](docs/screenshots/listening-exam.png)

### 8. Listening practice

In practice mode you control the audio.

1. Use the player at the top to play, pause, skip 5 seconds or seek.
2. Click **Check answers** to check the current part.
3. The **Transcript** of the part appears under the questions.

![Practice player](docs/screenshots/listening-player.png)

![Transcript after checking](docs/screenshots/listening-transcript.png)

### 9. Settings

1. **Text size** for the exam screen.
2. **Contrast**, for example yellow on black.
3. **Content address**, where **Check for updates** looks for tests.

![Settings](docs/screenshots/settings.png)

### 10. Writing

1. Choose **Writing** on the test page, then **Practice** or **Real exam**.
2. Read the task on the left and type your answer on the right. **Words** counts as you type.
3. Switch tasks with **Part 1** and **Part 2**, and click **Finish** when you are done.

![Writing editor](docs/screenshots/writing-editor.png)

4. On the results page, **Grade with Gemini** gives a band and a comment for each of the four criteria. It needs a free key, see below.

![Graded Writing task](docs/screenshots/writing-graded.png)

### 11. History

1. Open **History** in the left menu. The cards show your attempts, latest band and best band for each section.
2. Use **All / Reading / Listening / Writing** to filter the chart and the list.
3. Put the mouse on a dot in the chart (or press Tab) to see the date and band. Turn on **Show as table** for the same data as numbers.
4. **Review mistakes** at the bottom lists your latest wrong answers. Click a row to open that attempt.

![History](docs/screenshots/history.png)

### 12. Full exam

1. Open a test that has Listening, Reading and Writing and click **Start full exam**.
2. Do Listening, then click **Submit**. A **Next section** screen tells you what comes next and does not show your score. Click **Start Reading**, then do the same for Writing.
3. If you close the app between sections, **Continue full exam** on Home takes you back.
4. After Writing, grade it with Gemini to see the **Estimated overall (without Speaking)** band next to the three section bands.

![Next section screen](docs/screenshots/full-next-section.png)

![Full exam results](docs/screenshots/full-results.png)

### 13. Updates

When a newer version is published, a notice with a **Download** button appears on Home. You can turn the check off in **Settings** with **Tell me when a new version is out**.

![New version notice](docs/screenshots/update-banner.png)

<p align="center"><img src="docs/readme/divider.svg" alt="" width="540"></p>

## Writing feedback (Gemini)

Writing is graded by Google Gemini with your own free API key. Nothing is graded until you press **Grade with Gemini**. Without a key everything else, including writing and the sample answers, still works.

**What goes to Google:** only when you press **Grade with Gemini**, the app sends the task text, the Task 1 image and your answer for that task. Nothing else leaves your computer, and nothing is sent in the background.

**Your key:** it is stored encrypted on your computer with the system's secure storage, is never shown again, and is used only for these requests. **Remove key** in Settings deletes it.

The grade is an estimate from an AI model, not an official IELTS mark.

New to this? [How to get a free Gemini key](docs/guide.md#how-to-get-a-free-gemini-key) is a step-by-step guide with screenshots.

![Where to paste the key](docs/screenshots/gemini-key.png)

<p align="center"><img src="docs/readme/divider.svg" alt="" width="540"></p>

## Test content

Tests are not bundled with the app, apart from one original sample in `sample-content/`. The app downloads them from a content repository described by a `manifest.json`.

- **Updates:** Library checks the manifest and lists new or changed tests. Every file is checked against a hash before it is installed, so a bad download never replaces a good test.
- **Default source:** `github.com/abulfazlgasimzada/ielts-content`.
- **Changing the source:** Settings has a content URL field. It must start with `https://` and point to a `manifest.json`. **Reset** restores the default.
- **Importing a folder:** **Import folder** installs tests from a local folder laid out like `sample-content/`.

<p align="center"><img src="docs/readme/divider.svg" alt="" width="540"></p>

## Writing your own tests

The format is described in [docs/content-format.md](docs/content-format.md). Check a content folder (manifest, tests, hashes) with:

```
npm run validate-content -- sample-content
```

### Listening audio

A Listening part points to an audio file in its folder, `.m4a` or `.mp3`, with its length in seconds:

```json
"audio": { "src": "listening/part1.m4a", "durationSec": 244 }
```

The file must be listed in the manifest `files` like every other file (`--write-hashes` does that). `durationSec` sets the exam timer: the sum of all parts plus 2 minutes to check the answers. The optional `transcript` is shown after the student checks their answers in practice mode. Details are in [docs/content-format.md](docs/content-format.md#listening).

The audio of the sample test is generated from `listening/script.json` with the macOS `say` voices and written back with the right durations:

```
npm run sample-audio
```

It is a dev tool for the sample test only, and needs macOS.

<p align="center"><img src="docs/readme/divider.svg" alt="" width="540"></p>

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
npm run build && npm run screenshots # refresh the annotated screenshots in the guides
npm run build && npm run demo        # re-record docs/readme/demo.gif (needs ffmpeg)
```

### Release a new version

Bump `version` in `package.json`, commit, then `git tag v1.0.0` and `git push --tags`. GitHub Actions builds the macOS and Windows installers and attaches them to the release.

After the workflow finishes, open the draft release on GitHub and press Publish.

<p align="center"><img src="docs/readme/divider.svg" alt="" width="540"></p>

## Roadmap

- [x] Phase 1: Reading
- [x] Phase 2: Listening
- [x] Phase 3: Writing, with feedback from your own free Gemini API key
- [x] Phase 4: attempt history, a full Listening → Reading → Writing exam, installers and CI

<p align="center"><img src="docs/readme/divider.svg" alt="" width="540"></p>

## Disclaimer

This project is not affiliated with IELTS, the British Council, IDP or Cambridge.

<p align="center"><img src="docs/readme/divider.svg" alt="" width="540"></p>

## Author

Made by **desttex**.

<p>
  <a href="https://desttex.me"><img src="docs/buttons/portfolio.svg" alt="Portfolio: desttex.me"></a>
  &nbsp;
  <a href="https://instagram.com/desttex.me"><img src="docs/buttons/instagram.svg" alt="Instagram: @desttex.me"></a>
</p>

<p align="center"><img src="docs/readme/divider.svg" alt="" width="540"></p>

## License

MIT, see [LICENSE](LICENSE).
