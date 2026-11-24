# Hollow Knight integration

A [Hollow Knight Modding API](https://github.com/hk-modding/api) mod. It connects to the Game Learning hub (see [PROTOCOL.md](../../docs/PROTOCOL.md)) and:

- sends `player.died` when the Knight dies, `player.rested` at a bench, `area.entered` in a new region and `boss.started` when an enemy with 200+ health appears;
- applies effects on the game's main thread: `currency.grant` (Geo) and `health.restore`;
- **draws the questions inside the game** (since 0.2.0): works in full screen and with a controller.

## Questions in the game

When the Knight dies, the game pauses and a question card appears in the middle of the screen.

| Action                     | Keyboard (default)                           | Controller     |
| -------------------------- | -------------------------------------------- | -------------- |
| Choose                     | Up / Down, or keys **1–4** (answers at once) | D-pad / stick  |
| Answer                     | Jump (**Z**)                                 | Jump (**A**)   |
| Later (skip this question) | Attack (**X**)                               | Attack (**X**) |
| Hint (when hints are on)   | Dash (**C**) or **H**                        | Dash (**RT**)  |

**Settings inside the game:** Options → Mods → Game Learning lists the companion's settings (template, when questions come, hints, time limit, rewards, facts, study breaks, daily goal), changed with left/right like the game's own options. Each change is saved in the app, which restarts a few seconds later; the mod reconnects by itself. The menu is in English (the game's menu font has no Arabic letters). The full list stays in the app (tray → Settings). With a PIN lock, the menu cannot change anything.

Questions only start once a save is loaded, never on the title screen.

The question card follows the accessibility settings: **Text size**, **High contrast** and **Time to read the answer** (also in the game menu). When Hollow Knight has its own settings in the app (Settings for → Hollow Knight), changes from the game menu go there.

These are your own Hollow Knight bindings. After answering, the result shows for a few seconds (press Jump to close it sooner), then the game continues. The question is read aloud by the app when the pack has audio.

Arabic is shaped and laid out right to left by the mod itself (`src/ArabicText.cs`), because Unity's built-in text cannot.

Prefer the app's window instead? Set `"questionScreen": "overlay"` in the settings file (tray icon → Open settings file).

## Install (players)

1. Download from [Releases](https://github.com/Mohammed-Hashim18/LearnThroughGames/releases):
   - `GameLearning-Setup-<version>.exe` (the app)
   - `GameLearning-HollowKnight-<version>.zip` (this mod)
2. Install the app and start it. A ⭐ icon appears in the tray.
3. Open [Lumafly](https://themulhima.github.io/Lumafly/) → **Manually Install** → pick the zip. Lumafly installs the Modding API if it is missing.
4. Start Hollow Knight (any screen mode, full screen included).
5. Die. The game pauses and a question appears. Answer with **1–4**, or choose with Up/Down and press Jump.

Without Lumafly: copy `GameLearning.dll` to `hollow_knight_Data\Managed\Mods\GameLearning\` (the Modding API must already be installed).

**Something wrong?** Right-click the tray icon → **Open log**. The game's own log is `%APPDATA%\..\LocalLow\Team Cherry\Hollow Knight\ModLog.txt`.

## Build (developers)

Needs the .NET SDK and Hollow Knight with the Modding API installed (the build references the game's DLLs, so CI cannot build it).

```sh
pnpm mod:install   # build and copy into the game's Mods folder
pnpm mod:zip       # build integrations/hollow-knight/bin/GameLearning-HollowKnight-<version>.zip
```

If the game is not in the default Steam folder, add
`-p:HollowKnightManaged="D:\Games\Hollow Knight\hollow_knight_Data\Managed"`.

| File                     | What it does                                         |
| ------------------------ | ---------------------------------------------------- |
| `src/GameLearningMod.cs` | Mod entry: hooks death and bench, sends events       |
| `src/HubConnection.cs`   | WebSocket client, discovery file, pairing, reconnect |
| `src/QuestionCard.cs`    | The question card: drawing, input, pausing the game  |
| `src/ArabicText.cs`      | Joins Arabic letters and lays them out right to left |
| `src/Effects.cs`         | Applies effects and reports `effect.result`          |
| `src/MainThreadPump.cs`  | Runs work on Unity's main thread                     |
