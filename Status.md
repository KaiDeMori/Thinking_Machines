# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the documentation and is reached **by reference**, never re-cited here.

## Where we are

The app runs end-to-end: onboarding → meet-Otis → Home → Topic → deferred reveal, with the notebook and conversation persistence, realms pulled mid-conversation through `read_realm`, the visual worlds and their shelf, online tools on the main turn, the soundscape topic and its listening-suggestion visual, the ruse_generator activity, and transparent failure turns. M-Tester is built up to its tuning: the tester log export (browser-stored diagnostics log plus the export overlay), the chat rendering fixes (bundled emoji font, HTML passthrough behind DOMPurify, wrapped code blocks, structured error detail), and the layout structure (fixed actions in the viewport corners — Home, Configuration, the forward step, Show me — with inline controls in the page flow; viewport reset on every transition and on in-place content changes; space-keeping flip controls; the mugshot picker; one field gap token). The shelf is cut to the blank screen (the base visual: a veil in a persisted colour, fading in and out) and the cloud worlds; animated typography, away, and soundscape are parked. Two browser rounds done by the user; the blank screen awaits its round. Design pointers for each: `documentation/INDEX.md`.

## Next step

M-Tester, step 1 — browser round on the fixed actions and the picker, then layout tuning. Steps and scope: `documentation/roadmap_and_milestones.md`.

## Postponed

M8 — Backup / Restore, per `documentation/roadmap_and_milestones.md`. Deferred until M-Tester is done, since some shapes and requirements might still change.

## Pointers

- Roadmap & milestones (forward work + the `[OPEN]` items) — `documentation/roadmap_and_milestones.md`
- The map of the documentation — `documentation/INDEX.md`
- HandOver protocol — `prompts/HandOver_protocol.md`
