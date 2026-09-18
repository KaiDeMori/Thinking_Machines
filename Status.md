# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the documentation and is reached **by reference**, never re-cited here.

## Where we are

M-Tester is built and verified by the user in real sessions: the tester log export (browser-stored diagnostics log plus the export overlay), the chat rendering fixes (bundled emoji font, HTML passthrough behind DOMPurify, wrapped code blocks, structured error detail, KaTeX math rendering on markdown-it 15 with linkify restricted to explicit `http(s)://` addresses), the fixed actions in the viewport corners (Home, Configuration, the forward step, Show me) with inline controls in the page flow, the viewport reset on every transition and on in-place content changes, the mugshot picker, the field gap token, and the shelf cut to the blank screen (the base visual: a veil in a persisted colour, fading in and out) and the cloud worlds, with animated typography, away, and soundscape parked.

Built since, green on typecheck and production build, not yet seen in the browser: the diagnostics log overlay's Save to file, and backup and restore (Configuration → Backup and restore, plus Restore a backup on the first-startup technical configuration page; the archive is one zip of the whole install, the API key excluded, restore replaces everything after a confirm and reloads). `fflate` is a new runtime dependency. Design pointers for each: `documentation/INDEX.md`. The full test suite has not been run since the markdown-it 15 upgrade, and the backup modules have no tests yet.

## Next step

Verify in the browser: save the log to a file; create a backup; restore it into a fresh profile (`tabula_rasa` first, then Restore a backup on the technical configuration page, then the key) and into a populated one; provoke the refusals with a non-backup file. Then tests for the pure seams (`src/backup/backup_archive.ts` round trip with a Blob and its refusals, `src/ui/file_download.ts` filename builder, the store-set check in `src/backup/persistence_sweep.ts`), then the M-Tester closing step — the release: `documentation/roadmap_and_milestones.md`. Layout tuning by eye continues alongside (Step 1 there). One thing not yet seen in the browser: a provoked failure notice.

## Pointers

- Roadmap & milestones (forward work + the `[OPEN]` items) — `documentation/roadmap_and_milestones.md`
- The map of the documentation — `documentation/INDEX.md`
- HandOver protocol — `prompts/HandOver_protocol.md`
