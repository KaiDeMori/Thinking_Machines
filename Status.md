# Status — the hand-over baton

> How to use and update this file: see `HandOver_protocol.md`.

## Where we are right now

M1 (walking skeleton) + flow correction (FC1–FC5) are complete and **manually verified end-to-end**: wipe storage → technical config → create user → onboarding → Home → start a Topic (prompt box hidden until a question is clicked, then revealed + focused) → type → autosave → reload to confirm draft survives → Send → latest reply only (sanitised) → flip `← N / M →` → Back to Home → shelf shows Topic → Continue → second user confirmed separate shelf/profile.

One fix landed this session: the prompt box on the Topic Start page is now **hidden until a question is selected** rather than `disabled`/re-enabled — Chromium doesn't re-engage caret/input state on a disabled→enabled textarea until a layout reflow, so we avoid toggling `disabled` entirely. `planning/application_flow.md` is updated to match.

`tsc`, `npm test` (30 tests), and `npm run build` are all green.

## Next step

**M2 — author the persona** (`soki/*.md`): content only, no architecture work. Write the real `soki/character/soki.character.md` and the four intent layers, grounded in `planning/philosophy.md` and `planning/soki_persona.md`. Iterate by reading real transcripts. See `planning/roadmap_and_milestones.md` for done-when.
