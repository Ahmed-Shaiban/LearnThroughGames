# Decision records

Short notes on big decisions: what we chose, what else we considered, and why. When a decision changes, add a new record that replaces the old one instead of editing history.

| #                                                | Decision                                                      | Status   |
| ------------------------------------------------ | ------------------------------------------------------------- | -------- |
| [0001](0001-typescript-monorepo.md)              | TypeScript monorepo; C# only inside game mods                 | Accepted |
| [0002](0002-game-protocol-over-websocket.md)     | Games talk to a local hub over a WebSocket protocol           | Accepted |
| [0003](0003-content-is-data.md)                  | Content packs are data linked by facts; no AI during play     | Accepted |
| [0004](0004-honest-rewards.md)                   | Rewards count only after the game confirms them               | Accepted |
| [0005](0005-progress-storage.md)                 | Progress in a JSON file behind an interface; SQLite later     | Accepted |
| [0006](0006-licenses.md)                         | Apache-2.0 for code, CC BY-SA 4.0 for public packs            | Accepted |
| [0007](0007-platform-neutral-core.md)            | Platform-neutral core; consoles and phones as future surfaces | Accepted |
| [0008](0008-everything-configurable.md)          | Everything configurable: layered settings, presets, profiles  | Accepted |
| [0009](0009-reuse-first-trusted-dependencies.md) | Reuse first, with few and trusted dependencies                | Accepted |
