# User guide

Step-by-step instructions for every part of the app. In the screenshots, the orange ring
shows the button or field to use and the number in the circle is the step it belongs to.
All screenshots use the original sample test from `sample-content/`.

## Contents

1. [Add tests](#1-add-tests)
2. [Reading: practice](#2-reading-practice)
3. [Highlights and notes](#3-highlights-and-notes)
4. [Results](#4-results)
5. [Reading: real exam](#5-reading-real-exam)
6. [Listening: sound check](#6-listening-sound-check)
7. [Listening: real exam](#7-listening-real-exam)
8. [Listening: practice](#8-listening-practice)
9. [Settings](#9-settings)

---

## 1. Add tests

The app starts without tests. You can download them or import a folder.

![Empty library with the two buttons marked](screenshots/library-empty.png)

1. Open **Library** in the left menu and click **Check for updates**. The app reads the content
   source from Settings and lists the tests it finds. Click **Download** next to a test to install it.
2. Or click **Import folder** and choose a folder laid out like `sample-content/`. To try the app
   right away, pick the `sample-content` folder of this repository.
3. When the import is done, the test appears in the library. Click it to open it.

![Library with the sample test installed](screenshots/library.png)

---

## 2. Reading: practice

Practice mode lets you pause, use an optional timer and check your answers part by part.

![Test page with section, mode and Start marked](screenshots/detail.png)

1. Choose the section, **Reading**.
2. Choose the mode, **Practice**. Below you can untick passages you do not want, and switch the
   timer on or off.
3. Click **Start**.

![Ready screen](screenshots/ready.png)

4. The ready screen explains the rules of the mode. Click **Start test**.

![Reading practice with the answer field, question number and Check answers marked](screenshots/exam.png)

5. Type your answer in the field of a question.
6. Click a number in the bottom bar to jump to that question, or use the arrow buttons.
7. Click **Check answers** to check the current part.

![Checked answers](screenshots/practice-checked.png)

8. Every question now shows whether it was right, and the correct answer with an explanation for
   the ones you missed.
9. Click **Finish** when you are done. The result opens, see [Results](#4-results).

You can leave a test with **Exit**, or stop the clock with **Pause**. If the app is closed in the
middle of a test, it offers to continue the next time you open it.

---

## 3. Highlights and notes

Available in the Reading passages, as in the real computer-delivered test.

![Selected word with the Highlight and Notes buttons marked](screenshots/highlight-menu.png)

1. Select a word or a few words in the passage with the mouse. A small menu appears.
2. Click **Highlight** to mark the text. Select it again and click **Clear** to remove the mark.
3. Click **Notes** to attach a note to the selection.

![Writing a note](screenshots/note.png)

4. Type the note and click **Save**. All notes of a passage are listed under the **Notes** button
   at the top of the passage.

---

## 4. Results

When you finish or submit a test, the result opens. Older results are listed under **Results**
in the left menu.

![Results page](screenshots/results.png)

1. Your band estimate and the raw score.
2. The score of each passage (or part, for Listening).
3. Switch on **Mistakes only** to see just the questions you got wrong.
4. Click **Explanation** next to a question to see why the answer is right.

---

## 5. Reading: real exam

The exam mode follows the real test: full section, official timing, no pause, and an automatic
submit when the time is up.

Open the test, choose **Reading** and **Real exam**, click **Start**, then **Start test**
(as in [Reading: practice](#2-reading-practice)).

![Reading exam with the timer, Review and Submit marked](screenshots/exam-real.png)

1. The time left is shown at the top. **Hide timer** hides it if it distracts you.
2. Tick **Review** to mark the current question. Marked questions get a dot in the bottom bar,
   so you can find them again.
3. Click the check mark at the bottom right when you want to hand in.

![Submit confirmation](screenshots/exam-submit.png)

4. The app tells you how many questions are unanswered. Click **Submit** to finish, or
   **Go back** to continue.

---

## 6. Listening: sound check

A Listening exam starts with a sound check so you can set the volume before the audio begins.

![Sound check with the three controls marked](screenshots/listening-soundcheck.png)

1. Click **Play sound** to hear a short test tone.
2. Move the **Volume** slider until the tone is comfortable.
3. Click **Continue**. The audio of Part 1 starts straight away.

---

## 7. Listening: real exam

![Listening exam with the audio status and volume marked](screenshots/listening-exam.png)

1. The top bar shows which part is playing ("Part 1 audio is playing"). Like in the real test,
   the audio plays once and cannot be paused or replayed.
2. You can still change the volume at any time with the slider in the top bar.

Answer the questions while you listen. Questions of all four parts are in the bottom bar, so you
can move between parts. After the last part you get 2 minutes to check your answers, then submit
as in [Reading: real exam](#5-reading-real-exam).

If the app is closed during the audio, it continues from the saved position when you resume. If
an audio file is missing or cannot be played, a message appears and you can still answer the
questions.

---

## 8. Listening: practice

In practice mode you control the audio yourself.

![Practice player with the player and Check answers marked](screenshots/listening-player.png)

1. Use the player at the top: **Play** and **Pause**, **Back 5 seconds**, **Forward 5 seconds**,
   the seek bar and the volume.
2. Click **Check answers** when you want to check the current part.

![Transcript under the checked questions](screenshots/listening-transcript.png)

3. After checking, the **Transcript** of the part appears under the questions, so you can find
   out where each answer was said.

---

## 9. Settings

![Settings with text size, contrast and content address marked](screenshots/settings.png)

1. **Text size** changes the size of the text on the exam screen.
2. **Contrast** switches the exam screen to black on white, white on black or yellow on black.
3. **Content address** is the `manifest.json` used by **Check for updates**. It must start with
   `https://`. **Reset** restores the default.

The candidate name shown in the top bar of the exam can be changed on the same page.
