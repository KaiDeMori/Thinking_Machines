# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the documentation and is reached **by reference**, never re-cited here.

## Where we are

The app is testable end to end and verified by the user in real sessions in Firefox and Chrome: the tester log export, the chat rendering fixes, the fixed actions in the viewport corners, the viewport reset, the mugshot picker, the blank screen and the cloud worlds, backup and restore, the two pure themes, Anacron, the column-width and prompt-box sizing controls, the reserved scrollbar gutter, and the conversation history. Design pointers for each: `documentation/INDEX.md`.

M-History is closed: the shelf with its categories and unsorted region, the delete control, the sort dialog with its proposal call, Otis's read tools on every turn, and the "What have we talked about?" intent with its write tools — all verified by the user in real sessions, judged as working better than imagined. The storage shape is now frozen for the first tester install. The design is `documentation/experience/conversation_history.md`; the German placeholders are listed in `documentation/platform/internationalisation.md`. Gates at the close: `tsc` clean and the production build green; the full suite is the last gate and runs on the user's go.

## Next step

M-Tester, Step 1 — Layout tuning by eye in the browser, per `documentation/roadmap_and_milestones.md`: the corner offsets and sizes of the fixed actions, the spacing of the conversation page's regions, a short opacity transition on the overlay's Show me, and whatever else looks off; below roughly 52rem of viewport width every page's heading meets the Home button. Then the closing step: the release.

## Pointers

- Roadmap & milestones (forward work + the `[OPEN]` items) — `documentation/roadmap_and_milestones.md`
- The map of the documentation — `documentation/INDEX.md`
- HandOver protocol — `prompts/HandOver_protocol.md`
