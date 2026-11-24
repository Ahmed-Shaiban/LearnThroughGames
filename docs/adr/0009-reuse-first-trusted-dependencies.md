# 0009: Reuse first, with few and trusted dependencies

**Date:** 2026-11-24 · **Status:** Accepted

**Context.** A small team (and AI help) can write almost anything, but hand-written code for solved problems (Markdown, fonts, logging, updates, text shaping) is usually worse and needs our maintenance forever. The opposite mistake is just as real: every dependency is code we trust with the player's PC, and pulling in packages for small things grows the attack surface and the update work. We want a high-quality app, not a pile of random code.

**Decision.**

- **Reuse first.** Before building something, look for an open-source library, tool, standard or free asset that does it well. Use it when it is clearly better than what we would write. If it is close but not right, adapt it (or contribute upstream). If it is weak, skip it and write it ourselves.
- **A dependency must pass these checks** (write the reasons in the pull request):
  1. **License** fits Apache-2.0 distribution: MIT, ISC, BSD, Apache-2.0, or OFL for fonts and CC0/CC BY for assets. No GPL in the app or the mod; no "non-commercial" assets.
  2. **Trust:** widely used, a known maintainer or organization, releases in the last year, security issues handled.
  3. **Weight:** small for what it gives. Not worth a package: a few lines we can test ourselves (for example a Levenshtein distance).
  4. **Need:** it does something hard to get right (security, parsing, file formats, algorithms, accessibility, platform quirks).
- **Keep dependencies few and up to date.** Exact versions come from the lockfile; Dependabot proposes updates weekly; CI must pass before an update is merged. Remove a dependency when it stops being needed.
- **Assets** (fonts, sounds, icons) are bundled with the app, so they work offline and look the same on every PC. Their license and source are listed in [THIRD-PARTY.md](../../THIRD-PARTY.md).
- **Standards over inventions:** existing formats and protocols (JSON Schema, FSRS, Anki decks, WebSocket, Markdown) instead of our own.

**Already chosen this way.** ts-fsrs (spaced repetition), zod (validation and JSON Schema), ws, qrcode, fflate and node:sqlite (Anki import), react-markdown (lesson text), Noto Sans Arabic (font), Electron fuses (hardening). Kept our own on purpose: text matching for typed answers (small, tested, Arabic-specific), the log file (a few lines with a size limit), the settings form (generated from our schema; a form library would be heavier than the form).

**Considered.** Writing everything ourselves (full control, but slow and weaker). Adding a package for every task (fast now, fragile and risky later).

**Consequences.** New features start with a short search for existing tools. Reviews check the four points above. The quality checklist in [CONTRIBUTING.md](../../CONTRIBUTING.md) repeats them.
