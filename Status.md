# Status — the hand-over baton

> How to use and update this file: see `prompts/HandOver_protocol.md`. Keep it lean — current state and the next step only; everything else lives in the documentation and is reached **by reference**, never re-cited here.

## Where we are

The app is testable end to end and verified by the user in real sessions in Firefox and Chrome: the tester log export, the chat rendering fixes, the fixed actions in the viewport corners, the viewport reset, the mugshot picker, the blank screen and the cloud worlds, backup and restore, the two pure themes, Anacron, the column-width and prompt-box sizing controls, the reserved scrollbar gutter, the WebGL context notice, and the Home shelf as quiet one-line rows. Design pointers for each: `documentation/INDEX.md`.

The conversation history is scheduled ahead of the M-Tester release, because its storage shape can only land before the first tester install. The plan is `documentation/experience/conversation_history_plan.md`: the vocabulary, the principles, the design, the steps, and the progress. The roadmap holds M-History ahead of the M-Tester closing step.

M-Rename is done. The term of art "Topic" is gone from code, tests, docs, and the three `otis/` files that used it: the record is the conversation, the buttons are intents, "topic" is plain English. Persisted names changed with it: object stores `conversations` (keyed by `conversation_id`) and `meetings` (keyed by user and `meeting_kind`), the session-state pointer `active_conversation_id`, the usage record field `conversation_id`, the usage purpose `conversation_turn`. The wire text `<topic_label>` in the conversation opening stays verbatim on purpose. Gates at the close: `tsc` clean, the production build green, the full suite green at 72 files and 533 tests. Every store function and file the plan names now exists under its new name.

## Next step

M-History, Step 1 — Storage, per the plan: decide `first_prompt_line` at the start, then the four sort fields, the `by_user` and `by_category` indexes, the `conversation_categories` store, the multi-store write helper, the store functions with the emptied-category rule and the `tool_results` cleanup, the folded-categories session-state field, and `platform/data_and_storage.md`. Step 2 — Home pairs well in the same session. A full-suite run needs the user's go each time.

Layout tuning by eye continues alongside (M-Tester, Step 1); below roughly 52rem of viewport width every page's heading meets the Home button.

## Pointers

- The plan — `documentation/experience/conversation_history_plan.md`
- Roadmap & milestones (forward work + the `[OPEN]` items) — `documentation/roadmap_and_milestones.md`
- The map of the documentation — `documentation/INDEX.md`
- HandOver protocol — `prompts/HandOver_protocol.md`
