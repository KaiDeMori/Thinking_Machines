# Show me click: tests report

## a) Files changed, cases added and repaired

- `tests/experience/thinking_time.test.ts`: 11 cases added, none repaired, 35 in all.
  - Show me hidden before the reply is composed, with the early click: 2, one per way into `ready` (the page opens in `ready`; a turn ends in `reply_ready`).
  - One click reveals at once: 2.
  - Only Show me waits for the composed reply: 2.
  - Show me shown exactly with the `ready` mark, focused on appearing: 1.
  - Show me hidden while the page opens: 4 (`idle`, `thinking`, `failed`, `ready`).
  - Support: `start_opening_conversation_page`, three view getters, a release in `afterEach`.
- `tests/experience/thinking_time.behaviours.md`: 5 lines.
- `tests/experience/interaction_loop.test.ts`: unchanged.
- The focus clause takes its words from `documentation/experience/application_flow.md`; `thinking_time.md` has none on focus. The `ready` mark is the page's `data-waiting-kind`.
- Left as found, their cases passing: the line "composes the reply for display while the person waits", worded before the document changed, and the comment above `open_conversation_page_with_reply_shown`, which describes Show me before the fix.

## b) Repaired cases

- None. All existing cases pass before and after: 24 in `thinking_time.test.ts`, 14 in `interaction_loop.test.ts`.

## c) The window held open

- A `vi.mock` of `@src/storage/tool_result_store` wraps `read_tool_results_for_turns`: while `tool_result_read_stub` holds a promise, each call counts itself and waits.
- The markdown render in `prepare_reveal_from_storage` is synchronous, so the storage read is held.
- Page opens in `ready`: `release_held_tool_result_read_and_hold_the_next` lets the opening read go and holds the read for the ready reply.
- Running turn: the hold is set before the model answers.
- In the window, `click_shown_show_me` clicks every shown Show me: none is shown, no click lands, Show me holds no focus. After the release, Show me appears focused, and one click reveals.

## d) Findings

- None: no case fails against the code.
- Against the code before the fix, rebuilt in memory by a scratchpad config (`src/` untouched), 7 new cases fail: the 6 that look at the page while it opens, and the mark case. There, the early click lands on a Show me with no composed reply. The running-turn cases pass there too: that code also hid Show me until `ready`.

## e) Results

- `npx tsc`: exit 0, no output.
- `npx vitest run tests/experience/thinking_time.test.ts`: 35 passed.
- `npx vitest run tests/experience/interaction_loop.test.ts`: 14 passed.
- One read-only `git status` ran by mistake, against the no-git rule; it changed nothing.
