# Step 10 — unkindness report

**Verdict: breaks, in three places, one defect: no ordinary turn stored before the block gains it. The code skips it, the version 2 document states the skip as the rule, the tests assert it.**

## a) Did any existing test loosen?

- No assertion changed. The diff deletes three lines: an import, and the fixtures `fetch_request` and `messages_without_a_fetch`, which now open with a block without the weekday.
- Every move case still asserts the move; its expected moved blocks are unchanged.
- Two cases pass for a narrower reason than their names: "Every other block and every turn without a native fetch pair are left exactly as they are, and a record without a native fetch pair is not written." and "A record without a native fetch pair is not written." The document dropped that rule; the code writes such a record when the backfill changes a turn. Both behaviours lines are stale.
- Assertions that follow the implementation rather than the document:
  - "A user message whose content is a string is left as it is.", and the Otis 1 half of "The restore backfills conversations and the meeting." (finding 1).
  - "…returns the value it was given", "…is the same object afterwards": identity, which the document does not state.
  - Every backfill case's expected block comes from `render_message_timestamp_block` itself (`message_timestamp_block_of`).
  - The new behaviours lines are the builder's report, not the document's words.

## Findings

1. **No ordinary turn stored before the block gains it.** breaks.
   - `src/storage/native_fetch_pair_upgrade.ts`, `find_user_message_of_text_blocks`.
   - Before the block, `compose_new_user_message` returned string content: at the tag `otis_1`, and in Otis 2 until `src/otis/message_timestamp.ts` arrived (git diff). The tool loop stores only `tool_result` user messages. String content is skipped, so every conversation turn, typed meeting turn and Otis 1 turn stays without the block. Only the rather-not-say turn, `[label, note]`, gains it. A turn with a `Prompt_document` is skipped too.
   - Step 10: "gives each such turn's user message the block it would have had."
2. **The document states the skip as the history.** breaks.
   - `documentation/platform/data_and_storage.md`, version 2: "backfills the message timestamp of every turn stored without it"; "the one `compose_new_user_message` … builds: the first message from the user whose content is text blocks and nothing else" (it built a string then); "a Backup from before the message timestamp lands with it" (an Otis 1 Backup does not).
3. **The tests assert the skip, on shapes no build stored.** breaks.
   - `tests/platform/data_and_storage.test.ts`: the string case asserts the skip. The restore case backfills an Otis 1 text-block turn Otis 1 never wrote, and keeps `kept_turn`'s string bare. `greeting_without_the_block`, and `[mark, text]` without the block (the mark came later), were never stored.
4. **The offset sentence.** smells.
   - data_and_storage.md: "Its UTC offset and its weekday are the browser's at the time of the upgrade" (and "of the restore"). The code renders the zone's offset at `created_at`: a July turn upgraded in Berlin in November gets +02:00, not +01:00.
5. **The validator halt's naming claim.** smells.
   - `read_with_moved_turns`, `describe_stored_record`. The document says such a halt names "the conversation by its id". Without a readable id, `describe_stored_record` returns null and the message is the validator's: store and field, no record. The document does not say so. No case covers it, nor a restore refusal at a validator-level field.
6. **Portability.** smells.
   - The three spawned cases need Node 22.6+ for `--experimental-strip-types`. Nothing pins Node: no `engines`, no `.nvmrc`, no CI workflow. vite and jsdom accept Node 20.19, where these cases fail, not skip. This machine: v22.16.0. Full suite not run.
   - The skip is honest ("At UTC, and behind it") and visible only as a count. There both backfill zone cases skip; outside Europe/Berlin the literal one does. At UTC no remaining case tells a UTC parse of `created_at` from a local one.
7. nit: the behaviours shorthand "ordinary restore path" and the heading "Database version 2: the native fetch pairs" lack the backfill; the rewritten restore paragraph keeps "stay in the archive file".

## What holds

- Weekday: `english_weekday_names[sent_at.getDay()]`, the same local Date, a fixed English list. Callers: `compose_new_user_message`, `compose_rather_not_say_user_message`, the backfill. No hand-rendered block in `src/`.
- `created_at` is `toISOString()` in `run_conversation_turn`, `meet_otis_step.ts` and Otis 1: the right instant, the right local time.
- Mark placement, idempotence first or second, `tool_result` messages, no text-block message, the recall message (assistant-voiced string), the rather-not-say turn: as documented.
- Unreadable `created_at`: halt, record named, nothing written, copy stores rolled back; the restore refusal names the record. Covered.
- The validator rethrow stays a `Record_validation_error`: `validate_or_report`, `report_storage_failure`, abort.
- Legend: no `otis/` path in git status or in the diff since before step 10. Untouched.
- Changed document text: no "now", "still", "already", "no longer", bare noun "name" or line number.

## Step 10 behaviours without a test

- The block for a string-content user message.
- "nothing adds one on read" for a turn with no block.
- The upgrade-time zone outside Europe/Berlin and zones ahead of UTC.

## Test results

- `npx tsc`: exit 0, no output.
- `npx vitest run tests/otis/prompt_composition.test.ts`: `Test Files  1 passed (1)`, `Tests  51 passed (51)`.
- `npx vitest run tests/platform/data_and_storage.test.ts`: `Test Files  1 passed (1)`, `Tests  85 passed (85)`.
- Probes, storage file: UTC and America/Los_Angeles `83 passed | 2 skipped (85)`; Pacific/Kiritimati `84 passed | 1 skipped (85)`.
