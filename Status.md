# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the documentation and is reached **by reference**, never re-cited here.

## Where we are

The app is testable end to end and verified by the user in real sessions in Firefox and Chrome: the tester log export, the chat rendering fixes, the fixed actions in the viewport corners, the viewport reset, the mugshot picker, the blank screen and the cloud worlds, backup and restore, the two pure themes, Anacron, the column-width and prompt-box sizing controls, the reserved scrollbar gutter, the WebGL context notice, and the Home shelf as quiet one-line rows. Design pointers for each: `documentation/INDEX.md`. Typecheck and the full suite were green at the end of the session before last; the production build has not been run since.

The last session was a design session with no code changes. The conversation history, formerly parked for after the release, is now scheduled ahead of it, because its storage shape can only land before the first tester install. The vocabulary, the principles, the design, and the steps are written down in `documentation/experience/conversation_history_plan.md`; the milestones M-Rename and M-History precede the M-Tester closing step in `documentation/roadmap_and_milestones.md`. The former design note `documentation/misc/topic_history_essence.md` is folded into the plan and removed.

## Next step

M-Rename — the plan's section The rename sweep, in the order its milestone section gives: the meeting store first, then the persisted names, then files, identifiers, routes, strings, docs, and tests. Ask for the `tests/` read permission at the session start. Close with `tsc`, the production build, and the full suite with the user's go, then tick the milestone in the plan's Progress section.

After it: M-History, Step 1 — Storage, same plan. Layout tuning by eye continues alongside (M-Tester, Step 1); below roughly 52rem of viewport width every page's heading meets the Home button.

## Pointers

- The plan — `documentation/experience/conversation_history_plan.md`
- Roadmap & milestones (forward work + the `[OPEN]` items) — `documentation/roadmap_and_milestones.md`
- The map of the documentation — `documentation/INDEX.md`
- HandOver protocol — `prompts/HandOver_protocol.md`
