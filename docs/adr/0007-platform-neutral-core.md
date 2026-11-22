# 0007: Platform-neutral core; consoles and phones as future surfaces

**Date:** 2026-11-22 · **Status:** Accepted

**Context.** We focus on Windows PC, but we want consoles and phones to be possible later without a rewrite. Consoles do not allow mods or overlays from outside; iOS does not allow overlays; Android does.

**Decision.**

- Separate three roles: **hub host**, **game integration**, **surface** (see [PLATFORMS.md](../PLATFORMS.md)).
- The protocol lets surfaces describe themselves (`surface` in the client hello), and lets a game show questions in its own UI (`capabilities.surface` in the game hello). Both are optional, so v1 stays backward compatible.
- `core`, protocol messages and content schemas use no Node-only APIs, enforced by a test. Node-only code lives in separate entry points (`content/fs`, `protocol/discovery`) and in the hub.
- The hub's listen address is configurable but stays on `127.0.0.1` until LAN pairing (QR code, per-device tokens) is built.

**Considered.** A separate mobile codebase later (duplicated rules, drift). Opening the hub to the network now (unsafe with a shared token).

**Consequences.** Contributors can add a phone page, a Minecraft Bedrock pack for console players, or an Android app by reusing the same engine and protocol. Nothing in this ADR is built for those devices yet; only the foundations are.
