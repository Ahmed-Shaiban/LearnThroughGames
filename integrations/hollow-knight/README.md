# Hollow Knight integration

A [Hollow Knight Modding API](https://github.com/hk-modding/api) mod. It connects to the Game Learning hub (see [PROTOCOL.md](../../docs/PROTOCOL.md)) and:

- sends `player.died` when the Knight dies, and `player.rested` at a bench;
- applies effects on the game's main thread: `currency.grant` (Geo) and `health.restore`.

## Install (players)

1. Download from [Releases](https://github.com/Mohammed-Hashim18/game-learning/releases):
   - `GameLearning-Setup-<version>.exe` (the app)
   - `GameLearning-HollowKnight-<version>.zip` (this mod)
2. Install the app and start it. A ⭐ icon appears in the tray.
3. Open [Lumafly](https://themulhima.github.io/Lumafly/) → **Manually Install** → pick the zip. Lumafly installs the Modding API if it is missing.
4. Start Hollow Knight with **Options → Video → Full Screen: Off or Borderless**. The overlay cannot draw over exclusive full screen.
5. Die. A question appears. Answer with **1–4** or the mouse.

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
| `src/Effects.cs`         | Applies effects and reports `effect.result`          |
| `src/MainThreadPump.cs`  | Runs work on Unity's main thread                     |
