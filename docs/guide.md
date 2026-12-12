<p align="center"><img src="icon.png" alt="Bandwise icon" width="128" height="128"></p>

# Bandwise user guide

*Free IELTS practice · by desttex*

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
10. [Writing: the editor](#10-writing-the-editor)
11. [Writing: results and grading](#11-writing-results-and-grading)
12. [History](#12-history)
13. [Full exam](#13-full-exam)
14. [Updates](#14-updates)
15. [Writing feedback (Gemini)](#writing-feedback-gemini)
    - [How to get a free Gemini key](#how-to-get-a-free-gemini-key)
    - [Add the key to the app](#add-the-key-to-the-app)

---

## 1. Add tests

The app starts without tests. You can download them or import a folder.

![Empty library with the two buttons marked](screenshots/library-empty.png)

1. Open **Library** in the left menu and click **Check for updates**. The app reads the content
   source from Settings and lists the tests it finds. Click **Download** next to a test to install it.
2. Or click **Import folder** and choose a folder laid out like `sample-content/`. To try the app
   right away, pick the `sample-content` folder of this repository.
   You can also choose a folder that holds just `test.json` and the images or audio it uses, or a
   folder of such test folders. No `manifest.json` or hashes are needed.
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

---

## 10. Writing: the editor

Writing has two tasks. In **Real exam** mode you get one 60-minute timer for both. In **Practice**
mode you can pick Task 1, Task 2 or both, and the timer is optional. Choose **Writing** on the test
page and start it like any other section (see [Reading: practice](#2-reading-practice)).

![Writing editor with the task, answer box, word count and Part buttons marked](screenshots/writing-editor.png)

1. The task is on the left. Task 1 has a chart or diagram under the text.
2. Type your answer in the box on the right. There is no spell check, like in the real test. In
   Real exam mode you can only paste text that you copied from your own answers in this test.
3. **Words** shows how many words you have written. Task 1 needs at least 150, Task 2 at least 250.
4. Use **Part 1** and **Part 2** at the bottom left to switch between the tasks. Your text is kept.

Your answers are saved as you type. If the app closes, **Continue** on the home page brings you back
to the same text and the same time left. Click **Finish** (Practice) or **Submit** (Real exam) when
you are done.

---

## 11. Writing: results and grading

After you finish, the results page shows each task with your answer and its word count. A warning
appears when you wrote less than the minimum.

![Results with the Grade with Gemini button marked](screenshots/writing-results.png)

1. Click **Grade with Gemini** under the task. This needs a key, see
   [Writing feedback (Gemini)](#writing-feedback-gemini). Without a key, Writing still works and the
   page links to Settings. Grading takes a few seconds, sometimes up to a minute.

![Graded task with the four criteria and the task band marked](screenshots/writing-graded.png)

2. You get a band and a comment for each of the four criteria: task response, coherence and
   cohesion, lexical resource, and grammatical range and accuracy.
3. The task band is the average of the four, rounded to the nearest half band. Below it you find
   strengths and things to improve.

![Writing band at the top of the results](screenshots/writing-band.png)

4. When both tasks are graded, the **Writing band** appears at the top. Task 2 counts twice as much
   as Task 1. The grades are saved with the attempt.

If grading fails, for example because you are offline or the free limit is used up for now, the page
shows what happened and **Try again** appears. Nothing is lost. The grade is an estimate from an AI
model, not an official mark.

---

## 12. History

**History** shows your progress over time. It only uses finished attempts. Practice attempts that
did not cover the whole test have no band, so they are listed but not drawn on the chart.

![History with the summary, filter, chart and table switch marked](screenshots/history.png)

1. The cards at the top show, for Reading, Listening and Writing, how many attempts you have
   finished and your latest and best band.
2. Click a section name (**All**, **Reading**, **Listening**, **Writing**) to show only that
   section. The filter changes the chart and the list below it.
3. The chart has one line for each section, with a dot for every attempt. Bands run from 0 to 9
   and dates run along the bottom. Put the mouse on a dot, or press Tab to reach it, to see the
   section, the date and the band. Only one attempt in a section shows as a single dot.
4. Turn on **Show as table** if you prefer numbers. The table lists the same attempts.

![The same data as a table](screenshots/history-table.png)

5. The table has one row for each attempt: date, section and band. Turn the switch off to go back
   to the chart.

![Finished attempts, with a full exam as one row](screenshots/history-list.png)

1. Under the chart, **Finished attempts** lists your results, newest first. Click a row to open
   its results. The three sections of one full exam are shown as a single row (see
   [Full exam](#13-full-exam)).

![Review mistakes](screenshots/history-mistakes.png)

1. **Review mistakes** lists your latest wrong answers from Reading and Listening, with your
   answer and the correct one.
2. Click a row to open the results of that attempt and read the explanation.

---

## 13. Full exam

The full exam is Listening, Reading and Writing in one sitting, in that order, about 2 hours 45
minutes. Results are hidden until the whole exam is done. Speaking is not part of the app.

![Test page with the Full exam card marked](screenshots/full-exam-card.png)

1. Open a test from the library. The **Full exam** card appears above the section choice only when
   the test has a full Listening, a full Reading and a full Writing section.
2. Click **Start full exam**. The Listening exam starts first. It works like the real exam in
   [Listening: real exam](#7-listening-real-exam).
3. Click **Submit** when you are done, then confirm. You can hand in early.

![The Next section screen](screenshots/full-next-section.png)

4. A plain screen tells you the section is finished. It does not show your score. It says what
   comes next and how long it takes.
5. Click **Start Reading** when you are ready. The Reading clock starts only now.
6. Do the same for Writing: **Submit**, then **Start Writing**, then write both tasks.

If you close the app between sections, nothing is lost. **Home** shows the full exam so you can
carry on later. Each section keeps its own saved clock, and no section can be skipped or repeated.

![Home with Continue full exam](screenshots/full-continue.png)

1. Click **Continue full exam** on Home to go on from where you stopped.
2. **Discard full exam** deletes every section of that full exam.

![Full results before Writing is graded](screenshots/full-results-ungraded.png)

1. After Writing is submitted, the results page shows one row for each section. The overall band
   is not shown until Writing has a band.
2. Click **Grade Writing** and grade both tasks with Gemini (see
   [Writing feedback (Gemini)](#writing-feedback-gemini)).

![Full results with the overall band](screenshots/full-results.png)

1. The overall band is the average of the Listening, Reading and Writing bands, rounded to the
   nearest half band. It is marked **Estimated overall (without Speaking)** because it leaves out
   Speaking.
2. Each section has its own row with its band.
3. Click **Detailed results** to open the full results of that section.

---

## 14. Updates

When a newer version of the app is published, the app tells you. It checks once when it starts
and then once a day. It only asks for the number of the latest release on GitHub and sends nothing
about you. If the computer is offline, nothing is shown.

![Home with the new version notice](screenshots/update-banner.png)

1. A notice with the new version number appears at the top of **Home**.
2. Click **Download** to open the release page in your browser, then download the installer for
   your system and install it as described in the README.
3. Click **Dismiss** to hide the notice for that version. It comes back when an even newer version
   is published.

![Settings with the update switch marked](screenshots/settings-updates.png)

1. To stop the check, open **Settings** and untick **Tell me when a new version is out**. It takes
   effect at once.

---

## Writing feedback (Gemini)

Feedback on your Writing comes from Google Gemini, using your own free key. The key is stored
encrypted on your computer. The key is sent to Google when you save it (to check it) and when the
model list loads. Your answer, the task text and the Task 1 image are sent only when you press
**Grade with Gemini**, and nothing else is sent.

### How to get a free Gemini key

1. Open [Google AI Studio](https://aistudio.google.com/apikey) in your browser.
2. Sign in with a Google account.
3. Click **Create API key**. If it asks for a project, choose **Create API key in new project**.
4. Copy the key that appears. It is a long line of letters and digits.
5. Keep the page open until the key is pasted into the app, then continue below.

The free plan has daily limits. If you hit them, the app tells you and you can grade again later.

### Add the key to the app

![Settings with the key field and Save key marked](screenshots/gemini-key.png)

1. Open **Settings** and find **Writing feedback (Gemini)**. Paste the key into **Gemini API key**.
2. Click **Save key**.

![The explanation shown the first time](screenshots/gemini-explain.png)

3. The first time, the app explains what is sent to Google. Read it and click **Save key** again to
   confirm. The app checks the key with Google before it saves it.

![Settings after the key is saved](screenshots/gemini-saved.png)

4. **Key saved** shows that the key is stored.
5. **Model** is **Automatic** by default, which picks a suitable model for your key. You can choose
   another one from the list.
6. **Remove key** deletes the key from your computer. You can add it again at any time.
