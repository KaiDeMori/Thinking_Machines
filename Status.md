# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the documentation and is reached **by reference**, never re-cited here.

## Where we are

The app is testable end to end and verified by the user in real sessions in Firefox and Chrome: the tester log export, the chat rendering fixes, the fixed actions in the viewport corners, the viewport reset, the mugshot picker, the blank screen and the cloud worlds, backup and restore, the two pure themes, Anacron, the column-width and prompt-box sizing controls, the reserved scrollbar gutter, and the Home shelf as quiet one-line rows. Design pointers for each: `documentation/INDEX.md`.

M-Rename is done: the record is the conversation, the buttons are intents, and the persisted names changed with it. M-History follows the plan `documentation/experience/conversation_history_plan.md` and is built through Step 5. Steps 1 and 2 — the storage shape, and the Home shelf with its two regions, the fold state, and the delete control — are verified by the user in the browser. Steps 3 to 5 — the sort dialog with its proposal call, Otis's three read tools on every turn, and the `talked_about` intent with its write tools and their chat statements — are built, `tsc` clean, and unit-tested, but not yet seen in a real session. The intent prose `otis/intents/talked_about.intent.md` is a first draft for the user's judgement. Every touched test file is green; the full suite has not been run since M-Rename.

## Next step

The one browser session that closes Steps 3 to 5, against the plan's done-lines: sort real conversations, including one into a new category and one re-sorted; a conversation in which Otis reaches for the history tools — reach when the person refers back, restraint when nothing points back, use of what it found; a "What have we talked about?" conversation with a rename, a merge, and a sort from the pile. The plan's "Decided by testing" defaults are judged in the same session, and the intent prose with them.

Then the closing step: the full suite with the user's go, `tsc`, the production build; the plan's design sections become `experience/conversation_history.md` and the plan file goes; `INDEX.md`, `roadmap_and_milestones.md`, and this file are updated; the German placeholders are listed under Known gaps in `platform/internationalisation.md`.

Layout tuning by eye continues alongside (M-Tester, Step 1); below roughly 52rem of viewport width every page's heading meets the Home button.

## Pointers

- The plan — `documentation/experience/conversation_history_plan.md`
- Roadmap & milestones (forward work + the `[OPEN]` items) — `documentation/roadmap_and_milestones.md`
- The map of the documentation — `documentation/INDEX.md`
- HandOver protocol — `prompts/HandOver_protocol.md`
