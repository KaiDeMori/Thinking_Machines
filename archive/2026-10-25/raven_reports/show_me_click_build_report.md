# Show me click: build report

## a) The choice

- Show me stays hidden until the reply is composed, so a click before that cannot happen.
- Decided by the waiting states in `documentation/experience/thinking_time.md`: "`ready` — the state line changes (`conversation.ready_state_line`), and Show me appears beneath it." Show me belongs to the ready state.

## b) What changed

- `src/pages/conversation_page.ts`, inside `initialize_conversation_page`:
  - `reveal_button` starts hidden, like the overlay's Show me. Before, it showed in its fixed slot during the opening reads, in every state.
  - `apply_waiting_visibility`: `reveal_button.hidden = !ready || pending_reveal === null`. The page opens in `ready` (`initial_waiting_state`) before `prepare_reveal_from_storage` has composed the reply; Show me waits for it.
  - Both callers run `render_waiting_area({ kind: "ready" })` right after `prepare_reveal_from_storage`; it sets `data-waiting-kind` `ready`, then calls `apply_waiting_visibility`: mark and Show me arrive in one synchronous step.
  - `handle_reveal`, focus and timing unchanged.
- `documentation/experience/thinking_time.md`, the deferred reveal: "composes the reply for display while the person waits" became "composes the reply for display before Show me appears". The other Show me sentences match the code.
- No helper touched: the overlay's Show me appears on `finish`, which runs only once the reply is composed.

## c) Behaviours to test

- Before the reply is composed, Show me is hidden, on opening a `ready_to_reveal` conversation and after a running turn's reply; a click cannot happen.
- During the page's opening reads, Show me is hidden in every state.
- Once the reply is composed, a click on Show me reveals: the turn is `complete`, the reply shows.
- `reveal_button.hidden` is false exactly while `.waiting-area` carries `data-waiting-kind` `ready`; Show me takes focus when it appears.
- Nothing else changed its timing: state line, shelf, prompt box, conversation view, flip controls, sort button, presence images.

Existing tests that click Show me, as the reports name them: `tests/experience/interaction_loop.test.ts` (helper `open_conversation_page_with_reply_shown`, also used by the ruse round test) and `tests/experience/thinking_time.test.ts`. Per the reports, both wait for `data-waiting-kind` `ready` before clicking.

## d) Type check

- `npx tsc`: exit 0, no output.

## e) Not done

- Tests: not opened, not run, by instruction.
- If `prepare_reveal_from_storage` finds no `ready_to_reveal` turn (another tab revealed it), the page carries the ready mark without Show me, where before a Show me did nothing. Left as is.
- One read-only `git diff --stat` ran by mistake, against the no-git rule; it changed nothing.
