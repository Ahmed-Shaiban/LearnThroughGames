# 0008: Everything configurable: layered settings, presets and profiles

**Date:** 2026-11-22 · **Status:** Accepted (built step by step)

**Context.** Game Learning is not only for children. Adults learning a language, students preparing for exams and players who want a hard challenge will use it too. They need different difficulty, rewards, penalties and pacing. If each feature hard-codes its own behavior, we will have to rewrite features to make them adjustable later.

**Decision.**

- **One schema is the source of truth.** Every setting is defined once in a zod schema (`packages/hub/src/settings.ts` today), with a safe default, limits and a description. A JSON Schema is generated from it, so a settings screen can be built from the schema, and other platforms can read it.
- **Every new feature adds its knobs to the schema.** A feature with a fixed number in its code (a time limit, a reward size, a penalty) is not done until that number is a setting. Defaults stay gentle; players turn things up.
- **Settings come in layers.** A later layer overrides an earlier one, field by field:
  1. built-in defaults
  2. **preset** (a named bundle, for example _Gentle_, _Student_, _Challenge_, _Hardcore_)
  3. **pack defaults** (a pack can suggest values, for example a time limit for exam practice)
  4. **profile** settings (the player's own choices)
  5. **per-game** overrides (for example Geo rewards in Hollow Knight only)
  6. **room rules** in multiplayer: the host's rules win for fairness
- **Profiles.** Several people can share one PC. Each profile has its own settings and progress (for example two brothers, or a parent and a child).
- **A bad value never stops play.** An invalid field falls back to its own default and is reported in the log. The other fields still apply.
- **Safety settings can be locked.** A parent or teacher can lock settings (for example penalties, online play or AI chat) with a PIN, so the child cannot change them. Without a lock, everything is open.

**Considered.** Hard-coded behavior with a few switches (fast now, rewrite later). A separate config system per feature (inconsistent, no shared UI). Only presets (simple, but power users need single knobs).

**Consequences.** Settings stay one file per profile that people can read, plus a generated settings screen. Today we have layer 1 and layer 4 (one profile). Presets, profiles, per-game overrides, room rules, per-field fallback and locks are planned. Their order is in [ROADMAP.md](../ROADMAP.md), and they need no change to the schema approach.
