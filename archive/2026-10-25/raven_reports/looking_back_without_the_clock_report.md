# Looking back without the clock: report

## a) The real-time dependence

- No timer sits in the reveal path; the artificial thinking delay is mocked here.
- The clock is the poll. In `open_conversation_page_with_reply_shown`, `vi.waitFor` checks on real timers every 50 ms, its default, and clicks the first visible Show me.
- `initialize_conversation_page` (`src/pages/conversation_page.ts`) puts Show me, not hidden, into the fixed slot right after its first storage read. `handle_reveal` returns at once while `pending_reveal` is null, and `prepare_reveal_from_storage` sets it only after further fake-indexeddb reads and the reply's markdown render.
- A tick inside that window clicks a Show me that does nothing, and the helper never clicks again. The page enters `ready` with the prompt box hidden, and the second wait times out after 10 s with "The prompt box is not shown yet." Load stretches the window across a tick.
- Without load, the old helper polling every 1 ms failed all three of its tests that way.

## b) What changed

- Only `tests/experience/interaction_loop.test.ts`. The helper waits until the page's `.waiting-area` carries `data-waiting-kind` `ready`, and only then takes Show me and clicks it. New reader: `waiting_kind_of`.
- `render_waiting_area` writes that mark only after `prepare_reveal_from_storage` has composed the reply, so the click always reveals. `tests/experience/thinking_time.test.ts` already waits on the same mark before its Show me.
- Every wait is now on a state that holds once reached: poll timing changes the duration, never the outcome. Polling every 1 ms, the new helper passed three runs.
- No fake timers: the path has no coded delay to advance. No app promise for the reveal exists; `render_conversation_page` returns nothing. The waiting-area mark is the seam the source exposes.
- Both tests' assertions and the post-click wait are unchanged. No test name changed, so `tests/experience/interaction_loop.behaviours.md` is untouched. LF endings kept.

## c) Other tests the change touches

- "Ruse rounds › In a ruse round, Otis presents an almost-true statement." uses the helper, had the race, and passes.
- `send_follow_up_prompt` is unchanged; it never clicks Show me.

## d) Runs

- `npx tsc`: exit 0.
- Unloaded, 14 of 14 passed each time: 6.22 s, 6.86 s, 7.48 s.
- Loaded, three `node -e "for(;;){}"` spinners started from the session scratchpad on a 2-core machine; 14 of 14 passed each time: 76.68 s, 75.08 s, 70.65 s. Of that, tests: 3.23 s, 5.13 s, 3.54 s.
- Control, the old helper under the same load, its three tests only: 2 failed with "The prompt box is not shown yet.", 1 passed; 92.13 s. Fixed file restored, checksum matching.
- Bash `kill` hung on the spinners, so `Stop-Process` ended them; none remain.
- No load script was written; my edit script and backups are deleted.

## e) Findings

- Nothing needed the source.
- Left in the source: Show me shows before the page can act on it; a click then does nothing and is not retried. A person's click there is lost the same way.
