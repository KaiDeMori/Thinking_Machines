# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the documentation and is reached **by reference**, never re-cited here.

## Where we are

M-Tester is built and verified by the user in real sessions: the tester log export (browser-stored diagnostics log plus the export overlay), the chat rendering fixes (bundled emoji font, HTML passthrough behind DOMPurify, wrapped code blocks, structured error detail, KaTeX math rendering on markdown-it 15 with linkify restricted to explicit `http(s)://` addresses), the fixed actions in the viewport corners (Home, Configuration, the forward step, Show me) with inline controls in the page flow, the viewport reset on every transition and on in-place content changes, the mugshot picker, the field gap token, and the shelf cut to the blank screen (the base visual: a veil in a persisted colour, fading in and out) and the cloud worlds, with animated typography, away, and soundscape parked. Typecheck, the markdown suite, and the production build are green as of the end of the last session; the full test suite has not been run since the markdown-it 15 upgrade. Design pointers for each: `documentation/INDEX.md`.

## Next step

M-Tester closing step — the release: `documentation/roadmap_and_milestones.md`. Layout tuning by eye continues alongside (Step 1 there). One thing not yet seen in the browser: a provoked failure notice.

## Postponed

M8 — Backup / Restore, per `documentation/roadmap_and_milestones.md`. Deferred until M-Tester is done, since some shapes and requirements might still change.

## Pointers

- Roadmap & milestones (forward work + the `[OPEN]` items) — `documentation/roadmap_and_milestones.md`
- The map of the documentation — `documentation/INDEX.md`
- HandOver protocol — `prompts/HandOver_protocol.md`
