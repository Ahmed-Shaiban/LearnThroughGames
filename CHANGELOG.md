# Changelog

What changed in each release, for players and contributors. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/) (0.x: anything may still change).

## [Unreleased] (0.2.0)

Most of these still need a real test: see [docs/TESTING-STATUS.md](docs/TESTING-STATUS.md).

### Added

- **Questions inside Hollow Knight:** the game pauses and shows the question; keyboard and controller; Arabic shaped right to left.
- **Main window:** status, player, template and every action; opens at start, from the Start menu and with a left-click on the tray star.
- **Settings:** a settings window generated from the schema, templates by goal (and your own), players (profiles), a parent PIN lock, per-game settings, and the most-used settings inside Hollow Knight (Options → Mods → Game Learning).
- **More moments to learn:** benches, new areas, bosses, every N minutes, a warm-up, a short lesson at benches, facts while loading and from NPCs, study breaks.
- **More question types:** typed answers, ordering, matching; hints; an answer time limit.
- **Progress:** daily goal and streak calendar, My progress window, weekly summary, knowledge bonus.
- **Phone as an answer pad** (QR pairing on the home network).
- **Import** Anki decks, CSV, TSV and Quizlet exports.
- **Accessibility:** text size everywhere, high contrast, reduced motion, reading time.
- **Pipeline:** Markdown notes as a source, answer balancing, question review, thin-facts retry, model fallback rounds.

### Changed

- Clock-based questions wait until a save is loaded (no questions on the title screen).
- Lesson text uses react-markdown; the app bundles the Noto Sans Arabic font; the shipped app turns off risky Electron features.

## [0.1.0] - 2026-11-21

### Added

- First pre-release: the desktop overlay and the Hollow Knight mod. Dying asks a question from the pack; a right answer grants Geo in the game.
