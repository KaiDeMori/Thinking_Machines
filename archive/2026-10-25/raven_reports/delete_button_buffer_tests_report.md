# Delete button buffer: tests report

## a) Files changed

- `tests/experience/cloud_worlds.test.ts`: 7 cases added (12 runs) in "Custom styles", and `vi.useRealTimers()` in `afterEach`.
- `tests/experience/cloud_worlds.behaviours.md`: 7 lines under "Custom styles".
- `tests/experience/thinking_visuals.test.ts`: 2 cases repaired (4 runs), with `fake_the_timeouts` and `vi.useRealTimers()` in `afterEach`.
- Scope: the new cases follow the Delete sentences into `cloud_worlds.test.ts`; step B's cases live in `thinking_visuals.test.ts`. So two test files changed, not one; `thinking_visuals.behaviours.md` is unchanged.
- Line endings kept: CRLF in `thinking_visuals.test.ts`, LF elsewhere.

## b) Repaired cases

- "In the cloud world $world_id, New saves … Update hides again.": `fake_the_timeouts()` before the first click on Delete, `vi.advanceTimersByTime(delete_quiet_milliseconds)` between the clicks. The second `click()` fell in the quiet second; Update stayed shown.
- "The dialog opened by Update deletes the style.": the same two lines. The advance follows the reading of `asks_for_confirmation` and `styles_while_confirming`, so both are read in the quiet second.
- Every assertion kept.

## c) Timers and the double-click

- The module exports neither constant, so the tests use the documented values: 1000 ms ("a quiet second"), 5000 ms ("five seconds after the first").
- Each case fakes only `setTimeout` and `clearTimeout`; fake-indexeddb keeps the real `setImmediate`. `vi.waitFor` runs only after the dialog closes, since each check moves the fake clock 50 ms.
- Moments: 999 ms ignored and glowing, 1000 ms deletes, 4999 ms deletes, 5000 ms reads Delete.
- `click_with_count` dispatches `MouseEvent("click", { detail, bubbles: true })`; `double_click` sends `detail` 1, then 2; `detail` 0 stands for Enter or Space.
- Escape is the dialog's `cancel` event, which jsdom never fires for the key; a backdrop click targets the dialog.
- The dialog's `select()` on opening queues jsdom's select event on a 0 ms timeout, which the first run counted as a timer left after closing. `count_timers_added_from_now` counts only later timers: Delete leaves 0.

## d) Findings

- No case fails against the code.
- The double-click case passes on either guard, `event.detail > 1` or the quiet second; no documented sequence isolates the first.
- `cloud_worlds.md` states neither list item 6 (closing while armed) nor 7 (Reroll, display name, hotkey), and names no Cancel button. Their lines use the document's terms, not its sentences.

## e) Gate

- `npx tsc`: exit 0, no output.
- `npx vitest run tests/experience/cloud_worlds.test.ts tests/experience/thinking_visuals.test.ts`: 26 passed (19 and 7), three runs alike. Before the repair, 4 runs failed.
