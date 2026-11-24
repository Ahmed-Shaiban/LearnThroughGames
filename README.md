# Game Learning (working name)

An early, experimental open-source project: make the games people already play part of what they learn.

You keep playing your game (Hollow Knight first; Minecraft, Terraria… later). A companion turns your own study material into short challenges and brings them in at good moments, such as after a death. Correct answers earn rewards: XP in the companion, and in-game rewards (like Geo) where the game integration supports them.

**Status:** first prototype. Hollow Knight death → question on an overlay → answer → feedback → reward.

- **Roadmap (V1 / V2 / V3 and phases):** [docs/ROADMAP.md](docs/ROADMAP.md)
- **Want to help?** [CONTRIBUTING.md](CONTRIBUTING.md) and the [good first issues](https://github.com/Mohammed-Hashim18/LearnThroughGames/labels/good%20first%20issue)

| Doc                                         | What it covers                                            |
| ------------------------------------------- | --------------------------------------------------------- |
| [BRIEF.md](docs/BRIEF.md)                   | The original concept                                      |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md)     | How the parts fit together                                |
| [PROTOCOL.md](docs/PROTOCOL.md)             | How a game mod talks to the hub (for integration authors) |
| [CONTENT-FORMAT.md](docs/CONTENT-FORMAT.md) | How study material is stored                              |
| [IDEAS.md](docs/IDEAS.md)                   | Every idea, scored and placed in V1, V2 or V3             |
| [PRIVACY.md](docs/PRIVACY.md)               | What stays on the PC and what is sent                     |
| [PLAYTEST-GUIDE.md](docs/PLAYTEST-GUIDE.md) | How to test a session and give feedback (5 minutes)       |
| [TESTING-STATUS.md](docs/TESTING-STATUS.md) | What was tried in real use, and what still needs testing  |
| [PLATFORMS.md](docs/PLATFORMS.md)           | PC today; how consoles and phones can be added later      |
| [adr/](docs/adr/)                           | Big decisions and why                                     |

## How it fits together

```
Hollow Knight mod (C#) ──┐                       ┌── Overlay (Electron)
Simulator (fake game) ───┼── Game Protocol ── Hub ┤
Other games (later) ─────┘   (WebSocket)          └── Other screens (later)
```

| Folder                       | What                                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------- |
| `packages/protocol`          | The wire protocol (zod schemas + JSON Schema in `schema/`). The public contract for integrations.       |
| `packages/core`              | Engine with no IO: mechanics (when to ask), question choice (FSRS spaced repetition), grading, rewards. |
| `packages/hub`               | Local WebSocket service that runs the engine. Writes a discovery file so games can find it.             |
| `packages/locales`           | All player-facing text: one JSON file per language (`ar.json`, `en.json`).                              |
| `packages/content`           | Content pack format: facts, lessons, questions.                                                         |
| `apps/desktop`               | Electron overlay that shows questions on top of the game.                                               |
| `apps/pipeline`              | CLI that turns a book into a content pack.                                                              |
| `integrations/hollow-knight` | Hollow Knight Modding API mod.                                                                          |
| `integrations/simulator`     | A fake game, so you can develop without owning one.                                                     |

## Install (players)

1. Download `GameLearning-Setup-<version>.exe` from [Releases](https://github.com/Mohammed-Hashim18/LearnThroughGames/releases) and run it. Windows may warn that the app is from an unknown publisher (it is not code-signed yet): choose **More info → Run anyway**.
2. Start **Game Learning**. Its main window opens: game status, XP, player, template, and buttons for settings, progress, phone and the content pack. A ⭐ icon also appears in the tray (bottom right): left-click it to open the window again, right-click for a quick menu. Closing the window keeps the app running next to your game (turn off **Open the main window when the app starts** in settings if you prefer it to wait quietly). It starts with a small example pack.
3. To study your own material, click **Choose content pack** in the main window and pick the pack folder (the one with `pack.json`).
4. For Hollow Knight, also download `GameLearning-HollowKnight-<version>.zip` and follow [the mod guide](integrations/hollow-knight/README.md). Since 0.2.0 the questions appear inside the game, so full screen and controllers work.

Tray menu: choose pack, open settings, open the log (useful when something goes wrong), hide/show XP, quit.

**Testing for us?** Follow the [play-test guide](docs/PLAYTEST-GUIDE.md) and fill in the [feedback form](https://github.com/Mohammed-Hashim18/LearnThroughGames/issues/new?template=playtest.yml).

## Build the installer (developers)

```sh
pnpm --filter @game-learning/desktop dist   # → apps/desktop/dist/GameLearning-Setup-<version>.exe
```

## Run it

Needs Node 24+, pnpm 10, and for the Hollow Knight mod the .NET SDK and the Hollow Knight Modding API (e.g. via Lumafly).

```sh
pnpm install
pnpm test                 # unit + end-to-end hub tests
pnpm mod:install          # build the Hollow Knight mod into the game's Mods folder
pnpm app                  # start the overlay (it starts the hub)
```

Then start Hollow Knight in **windowed or borderless** mode (the overlay cannot draw over exclusive fullscreen). Die, and a question appears. Answer with the number keys or by clicking. `Ctrl+Shift+Q` closes the overlay.

Without the game: run `pnpm sim` in a second terminal and press `d` to "die".

## Import flashcards (Anki, Quizlet, CSV)

Already have cards? Turn them into a pack without any AI:

```sh
pnpm import-deck my-deck.apkg --out packs/spanish          # Anki export (.apkg)
pnpm import-deck words.csv --out packs/words --typed       # CSV/TSV: question, answer[, deck]
```

Each card becomes a fact and a question: multiple choice (wrong choices come from other cards in the deck), or a typed answer with `--typed` and for Anki cloze cards. Each deck becomes a unit. Quizlet's export (term TAB definition) works as is. Media (pictures, sounds) are not imported; `pnpm pipeline audio -p <pack>` can add voice.

## Weekly summary

Once a week the app opens a short summary by itself (tray icon → **Weekly summary…** any time): answers and accuracy, minutes played, days played, days with the daily goal met, facts learned this week and facts to practise next. It stays on this PC.

## Phone as an answer pad

Tray icon → **Phone as answer pad → Connect a phone…** shows a QR code. Scan it with a phone on the same Wi-Fi: questions then also appear on the phone, and you can answer there (handy from the sofa, or when the game is in full screen). Each phone gets its own key; **Forget all phones** removes them. Details: [docs/PLATFORMS.md](docs/PLATFORMS.md#lan-pairing-built-phone-as-an-answer-pad).

## Progress report

See what was learned, fact by fact: **strong** (remembered over time), **learning**, **weak** (last answer wrong or under 60% right) and **not seen**.

```sh
pnpm report                      # the pack the app studies (from settings.json)
pnpm report --pack <dir> --all   # also list learning and strong facts
pnpm report --json               # for other tools
```

## Settings

Tray icon → **Settings…** opens a settings window (it is generated from the settings schema, so new settings appear there automatically). Saving restarts the app. Advanced: the same values live in `%APPDATA%\game-learning\settings.json`.

**Parent lock:** in the settings window, **Lock with a PIN** (4 to 8 digits). Then the settings, templates, players, content pack and phones can only be changed after entering the PIN. It is a soft lock: someone who can edit files on the PC can still change `settings.json` by hand.

**Players (profiles):** tray icon → **Player** switches between people sharing the PC; each has their own settings and progress. Add or rename players in the settings window.

The easiest way is a **template** for your goal (in the settings window, or tray icon → **Template**), then change any single setting. Values written in the file win over the template.

| Template (`preset`)              | For                                                                     |
| -------------------------------- | ----------------------------------------------------------------------- |
| `gentle`: Learn while having fun | The default: questions after deaths and at benches, facts while loading |
| `student`: Serious study         | + warm-up, a short lesson at benches, new areas, every 10 minutes       |
| `exam`: Exam prep                | + before bosses, every 5 minutes, a 5-question warm-up                  |
| `language`: Language practice    | Frequent short questions with voice, words while loading                |
| `child`: Child (calm)            | Fewer questions, bigger rewards, bigger text, no timer                  |
| `challenge`                      | Before bosses and in new areas, smaller rewards                         |
| `hardcore`                       | Everything on, no wait between questions                                |

**Your own templates:** save your settings as a template in the settings window, export it as a file, and import one someone shared (a teacher with a class).

More settings (time limits, penalties, typed answers) will join the presets as they are built ([ADR 0008](docs/adr/0008-everything-configurable.md)).

| Setting                  | Default         | What it does                                                                                                                                                                                        |
| ------------------------ | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `preset`                 | `gentle`        | A bundle of the values below: `gentle`, `student`, `challenge` or `hardcore`                                                                                                                        |
| `cooldownSeconds`        | `30`            | Minimum seconds between two questions after deaths                                                                                                                                                  |
| `askOnDeath`             | `true`          | Ask after a death                                                                                                                                                                                   |
| `askAtBench`             | `true`          | Ask when resting at a bench (at most once a minute)                                                                                                                                                 |
| `askOnNewArea`           | `false`         | Ask on entering a new region of the game                                                                                                                                                            |
| `askBeforeBoss`          | `false`         | Ask just before a boss fight (Hollow Knight: an enemy with 200+ health)                                                                                                                             |
| `askEveryMinutes`        | `0`             | Ask every N minutes of play; `0` = never                                                                                                                                                            |
| `currencyReward`         | `50`            | Geo (in-game money) for a right answer                                                                                                                                                              |
| `knowledgeBonus`         | `false`         | Geo grows with your answer streak (up to x2) and with what you know long-term (up to x2 more). On in Challenge                                                                                      |
| `rewardsInGame`          | `true`          | `false` keeps rewards in the companion (XP only)                                                                                                                                                    |
| `voice`                  | `true`          | Read questions aloud when the pack has audio (`pnpm pipeline audio`)                                                                                                                                |
| `xpBadge`                | `always`        | XP badge: `always`, `with-questions` (only while a question shows) or `never`. **Ctrl+Shift+H** hides or shows it any time                                                                          |
| `textScale`              | `1`             | Text size in every window of the app and on the in-game question card (`1.5` = 50% bigger)                                                                                                          |
| `highContrast`           | `false`         | Solid black cards, white text, a bright highlight (app and game)                                                                                                                                    |
| `readableFont`           | `false`         | Easy-to-read font (Atkinson Hyperlegible) for Latin letters; Arabic keeps Noto Sans Arabic                                                                                                          |
| `sounds`, `soundVolume`  | `true`, `0.6`   | Short sounds for right and wrong answers and rewards (made by the app, no sound files)                                                                                                              |
| `autoUpdate`             | `true`          | Download new versions from GitHub in the background; they install when the app closes                                                                                                               |
| `reduceMotion`           | `false`         | No sliding or fading cards                                                                                                                                                                          |
| `feedbackSeconds`        | `8`             | How long the answer stays on screen after answering                                                                                                                                                 |
| `questionScreen`         | `game`          | Where questions appear: `game` (drawn by the game's mod: full screen and controller) or `overlay` (the app's window)                                                                                |
| `studyBreakEveryMinutes` | `0`             | Study break: pause play every N minutes of play (`0` = never). Serious study and Exam prep use 25                                                                                                   |
| `studyBreakUnlock`       | `right-answers` | What ends the break: `right-answers`, `questions` or `minutes`                                                                                                                                      |
| `studyBreakAmount`       | `5`             | How many of them                                                                                                                                                                                    |
| `studyBreakSkippable`    | `true`          | Whether the player may end the break early (`false` for a parent-set break)                                                                                                                         |
| `npcFacts`               | `sometimes`     | Talking to a character sometimes shows a fact next to the conversation: `off`, `sometimes`, `often`                                                                                                 |
| `answerSeconds`          | `0`             | Seconds to answer, with a countdown (`0` = no limit); running out counts as wrong. Exam prep 30, Hardcore 20                                                                                        |
| `hints`                  | `0`             | Hints per question (0–3): grey out a wrong choice, a first letter or first item, then the lesson part. A right answer after a hint earns half. Serious study 1, Language and Child 2                |
| `games`                  | —               | Settings for one game only, e.g. `{ "hollow-knight": { "hints": 2 } }`. Easiest in the settings window: **Settings for → Hollow Knight**. With its own `preset`, the game starts from that template |
| `dailyGoal`              | `10`            | Questions per day; the badge shows today's progress, My progress shows the streak and a calendar (`0` = no goal)                                                                                    |
| `warmUpQuestions`        | `0`             | Review questions in a row when the game starts                                                                                                                                                      |
| `lessonAtBench`          | `false`         | At a bench, a short lesson section before the question                                                                                                                                              |
| `factsOnLoading`         | `true`          | A fact from your material while the game loads (games that support it)                                                                                                                              |
| `packDir`                | (none)          | Folder of the content pack to study                                                                                                                                                                 |

The pack can also be chosen with `--pack=<folder>` or the `GL_PACK` variable. If a value has a mistake, the app tells you in its log and uses the default for that value only.

## License

Code: [Apache-2.0](LICENSE). Content packs carry their own license; copyrighted textbooks stay private (`content/private/` is gitignored).
