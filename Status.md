# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the documentation and is reached **by reference**, never re-cited here.

## Where we are

The app runs end-to-end: onboarding → meet-Otis → Home → Topic → deferred reveal, with the notebook and conversation persistence, realms pulled mid-conversation through `read_realm`, the visual worlds and their shelf, online tools on the main turn, the soundscape topic and its listening-suggestion visual, the ruse_generator activity, and transparent failure turns. The tester log export (browser-stored diagnostics log plus the export overlay) is built and typechecks; browser verification and a test-suite run are pending. Design pointers for each: `documentation/INDEX.md`.

## Next step

M-Tester, step 1 — the chat rendering defects. Steps and scope: `documentation/roadmap_and_milestones.md`.

## Postponed

M8 — Backup / Restore, per `documentation/roadmap_and_milestones.md`. Deferred until M-Tester is done, since some shapes and requirements might still change.

## Pointers

- Roadmap & milestones (forward work + the `[OPEN]` items) — `documentation/roadmap_and_milestones.md`
- The map of the documentation — `documentation/INDEX.md`
- HandOver protocol — `prompts/HandOver_protocol.md`
