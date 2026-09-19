# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the documentation and is reached **by reference**, never re-cited here.

## Where we are

M-Tester is built and verified by the user in real sessions: the tester log export (browser-stored diagnostics log plus the export overlay), the chat rendering fixes (bundled emoji font, HTML passthrough behind DOMPurify, wrapped code blocks, structured error detail, KaTeX math rendering on markdown-it 15 with linkify restricted to explicit `http(s)://` addresses), the fixed actions in the viewport corners (Home, Configuration, the forward step, Show me) with inline controls in the page flow, the viewport reset on every transition and on in-place content changes, the mugshot picker, the field gap token, and the shelf cut to the blank screen (the base visual: a veil in a persisted colour, fading in and out) and the cloud worlds, with animated typography, away, and soundscape parked.

Built and verified by the user in real sessions since, including a restore into a fresh install: the diagnostics log overlay's Save to file, and backup and restore (Configuration → Backup and restore, plus Restore a backup on the first-startup technical configuration page; the archive is one zip of the whole install, the API key excluded, restore replaces everything after a confirm and reloads). `fflate` is a new runtime dependency. Also built and verified: the two pure themes, black on white and white on black, on a line of their own in the theme row (`platform/technology.md`, Theming); Anacron as the third visual representation beside Soki and Hypa; and the character asset folders cleaned to exactly the three content-named scene files each, the rest under `_originals/` (`platform/technology.md`, Fonts and preloading). Design pointers for each: `documentation/INDEX.md`.

Since then, also built and verified in the browser: the two per-user sizing controls on Topic start and the Conversation — the Wide / Narrow column toggle in the bottom-left corner and the prompt box's chevron that makes it tall in place — with the sizes as tokens (`experience/application_flow.md`, Column width and prompt box size); the reserved scrollbar gutter, so the reading column and the corner actions no longer shift between scrolling and non-scrolling pages; and the appearance page's heading kept in the reading column above its wide layout. The assistant-voiced message carrying the person information and the notebook page titles is now the recall message throughout code and docs (`otis/prompt_composition.md`).

Most recently, built and verified by the user in Firefox and Chrome: the WebGL world's context notice — the world reports a missing or lost WebGL context with a quiet in-scene sentence and a diagnostics log entry instead of silently drawing no clouds; the shelf button stays unconditional (`experience/cloud_worlds_consolidation.md`, The WebGL context notice). And the Home shelf relaid as quiet one-line rows, date and time first in an aligned column, the title cut to the row with the whole in the tooltip, the shelf at the wide width while the header keeps the reading column (`experience/application_flow.md`, Home). Typecheck and the full test suite are green as of the end of the last session; the production build was not run this session.

A design note on the topic history — stable positions, an unsorted and a kept tier, late naming, emergent places — is written down for after M-Tester in `documentation/misc/topic_history_essence.md`. Explicitly not for this release.

## Next step

M-Tester closing step — the release: `documentation/roadmap_and_milestones.md`. Layout tuning by eye continues alongside (Step 1 there); one known item is that below roughly 52rem of viewport width every page's heading meets the Home button. Before the release, run the production build once more.

## Pointers

- Roadmap & milestones (forward work + the `[OPEN]` items) — `documentation/roadmap_and_milestones.md`
- The map of the documentation — `documentation/INDEX.md`
- HandOver protocol — `prompts/HandOver_protocol.md`
