# Testing status

What has been **tried by a person in real use**, and what has only automated tests so far. Update this file when you test something (and say what you saw in the PR or issue).

- **Auto:** unit or end-to-end tests run in CI (`pnpm test`).
- **Seen:** the maintainer saw it work in a screenshot or a scripted run, but no player used it.
- **Real:** a person used it for real (in the game, on a phone, with a real deck…).
- Issues for untested features carry the label **`needs real test`**.

Last update: 2026-11-23.

## Tested in real use

| Feature                                                             | Auto | Seen | Real | Notes                                                                                           |
| ------------------------------------------------------------------- | ---- | ---- | ---- | ----------------------------------------------------------------------------------------------- |
| Hollow Knight death → question on the overlay → answer → Geo (v0.1) | ✅   | ✅   | ✅   | #11; borderless mode                                                                            |
| Overlay brought to front, unanswered questions expire after 60 s    | ✅   | ✅   | ✅   | Fix after the first real play-test                                                              |
| XP badge hide (Ctrl+Shift+H)                                        | —    | ✅   | ✅   |                                                                                                 |
| Arabic voice (Sawtak, Bilal) and English voice (Gemini Charon)      | ✅   | ✅   | ✅   | Samples heard; in-app playback not yet heard in a game                                          |
| AI pipeline on the grade 4 science book (all 5 units)               | ✅   | ✅   | ✅   | Real runs; lessons and questions reviewed by the AI `verify` and `review` steps, partly by hand |
| Windows installer 0.1.0                                             | —    | ✅   | ✅   | Started with a separate config folder                                                           |

## Not tested in real use yet

| Feature                                                               | Since | Auto           | Seen                               | Real               | How to test                                                                                                                                |
| --------------------------------------------------------------------- | ----- | -------------- | ---------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Questions inside Hollow Knight (pause, controller, Arabic text)       | 0.2.0 | ✅ hub, shaper | ✅ shaper image                    | ❌                 | Die in full screen; answer with keyboard and with a controller; check Arabic letters join and read right to left; the game resumes         |
| Ordering and matching in the game (pick one by one)                   | 0.2.0 | ✅ core        | —                                  | ❌                 | Use the example pack; Attack = undo                                                                                                        |
| Triggers: bench, new area, boss (200+ health), every N minutes        | 0.2.0 | ✅ core        | —                                  | ❌                 | Preset Hardcore; sit at a bench; walk into a new area; enter a boss room                                                                   |
| Typed answers, ordering, matching on the overlay                      | 0.2.0 | ✅ core        | ✅ screenshots                     | ❌                 | Example pack, `questionScreen: overlay`; typing takes focus and gives it back to the game                                                  |
| Overlay voice-only mode when the game shows questions                 | 0.2.0 | ✅ hub         | —                                  | ❌                 | Voice plays while the card is in the game                                                                                                  |
| Presets (tray and settings window)                                    | 0.2.0 | ✅ hub         | —                                  | ❌                 | Switch preset; the app restarts with new values                                                                                            |
| Settings window (generated from the schema)                           | 0.2.0 | ✅ hub         | ✅ screenshot                      | ❌                 | Change values, save, check they apply                                                                                                      |
| Players (profiles)                                                    | 0.2.0 | ✅ hub         | —                                  | ❌                 | Add a player, switch, progress is separate                                                                                                 |
| My progress window                                                    | 0.2.0 | ✅ hub         | ✅ screenshot                      | ❌                 | After playing, tray → My progress                                                                                                          |
| Phone as an answer pad (QR pairing)                                   | 0.2.0 | ✅ gateway     | ✅ scripted run on this PC         | ❌                 | Real phone on the same Wi-Fi; Windows firewall prompt; answer on the phone; Forget all phones                                              |
| Anki / CSV / Quizlet import                                           | 0.2.0 | ✅ importers   | ✅ sample CSV                      | ❌                 | Import a real Anki deck (old and new format) and play it                                                                                   |
| Notes (Markdown) as a source                                          | 0.2.0 | ✅ pipeline    | ✅ example pack built              | ⚠️ maintainer only | Write your own notes and build a pack                                                                                                      |
| Answer balancing, question review, thin-facts retry                   | 0.2.0 | ✅ pipeline    | ✅ real run                        | ⚠️ maintainer only | Next new book                                                                                                                              |
| Gemini ladder rounds when every model is busy                         | 0.2.0 | ✅ fake client | ✅ real run (waited and continued) | ⚠️ maintainer only |                                                                                                                                            |
| `pnpm report`                                                         | 0.2.0 | ✅             | ✅                                 | ⚠️ maintainer only |                                                                                                                                            |
| Unit 5 content and audio                                              | —     | ✅ check       | —                                  | ❌                 | Play-test with the learner                                                                                                                 |
| Settings templates by goal; own templates (save, export, import)      | 0.2.0 | ✅ hub         | —                                  | ❌                 | Settings window: pick Serious study, save as my template, export, import on another player                                                 |
| Warm-up questions when the game starts                                | 0.2.0 | ✅ core        | —                                  | ❌                 | Template Serious study; start the game; 3 questions in a row                                                                               |
| Bench lesson, then its question                                       | 0.2.0 | ✅ core, hub   | —                                  | ❌                 | Serious study; sit at a bench; read, press Jump/Continue, answer                                                                           |
| Facts while loading (room changes)                                    | 0.2.0 | ✅ core        | —                                  | ❌                 | Walk between rooms; a fact banner at the bottom for 5 s, play not paused                                                                   |
| Daily goal, day streak and 4-week calendar                            | 0.2.0 | ✅ core        | —                                  | ❌                 | Answer 10 questions; the badge shows 10/10 ✓; My progress shows the streak and calendar                                                    |
| Study break (pause until N right answers / questions / minutes; skip) | 0.2.0 | ✅ core        | —                                  | ❌                 | Set studyBreakEveryMinutes to 1; play; the game pauses, answer until it opens again; try Skip on the app, the phone and Attack in the game |
| NPC facts (a fact next to a conversation)                             | 0.2.0 | ✅ core        | —                                  | ❌                 | Talk to Elderbug a few times (npcFacts: often); a fact banner appears for 9 s; the NPC's words are unchanged                               |
| Knowledge bonus (more Geo with streaks and mastery)                   | 0.2.0 | ✅ core        | —                                  | ❌                 | Turn it on; answer 5 right in a row; the offered Geo grows                                                                                 |
| Answer time limit with a countdown                                    | 0.2.0 | ✅ core        | —                                  | ❌                 | Set answerSeconds to 10; wait; Time's up appears on every screen and counts as wrong                                                       |
