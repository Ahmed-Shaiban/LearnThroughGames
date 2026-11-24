# Security policy

Game Learning runs on players' PCs (often children's), talks to games on the same PC and, when a phone is paired, to phones on the home network. We take reports seriously.

## Report a problem privately

Please **do not open a public issue** for a security problem. Use GitHub's private reporting instead: **[Report a vulnerability](https://github.com/Mohammed-Hashim18/LearnThroughGames/security/advisories/new)** (Security tab → "Report a vulnerability").

Include what you found, how to reproduce it, and what an attacker could do with it. We will answer within a week, keep you updated, and credit you in the release notes unless you prefer not to be named.

## Supported versions

Only the latest release gets fixes. The project is a pre-release (0.x).

## What is in scope

- The desktop app and its local hub (port 47474 on 127.0.0.1): pairing tokens, message validation, the settings lock.
- The phone gateway (port 47475 on the home network): pairing codes, device tokens, which addresses may connect.
- The Hollow Knight mod and the content pipeline.
- Anything that could send a player's data off the PC without their choice (see [docs/PRIVACY.md](docs/PRIVACY.md)).

Known limits, by design: the parent PIN is a soft lock (someone who can edit files on the PC can change settings by hand), and the app is not code-signed yet.

## How we keep it safe

- Every message is checked against a schema; games and screens need a token from the hub's discovery file.
- App windows are sandboxed with a content security policy; risky Electron features are turned off in the shipped app (fuses).
- Few, trusted dependencies ([ADR 0009](docs/adr/0009-reuse-first-trusted-dependencies.md)), updated by Dependabot and scanned by CodeQL.
