# Backfill string content fix — report

Not opened: `tests/`, root `otis/`, `.realm.md`, `.intent.md`. No git, no vitest. Line endings kept.

## a) What changed

- `src/storage/native_fetch_pair_upgrade.ts`:
  - `add_missing_message_timestamp_block` follows the new rule.
  - `find_user_message_of_text_blocks` is renamed `find_user_message_of_turn`, because "text blocks" became false.
  - New helpers: `content_with_message_timestamp_block`, `is_tool_result_block`.
  - `move_native_fetch_pairs_of_record` keeps its signature. Nothing else in `src/` changed.
- `documentation/platform/data_and_storage.md`:
  - Heading: "…the native fetch pairs and the backfill". Its pointer in the storage seam paragraph matches.
  - User message bullets: every turn, string content included, and the string's shape. The block goes ahead of a `document` block.
  - Offset: the browser's zone when the handler runs, that zone's offset at `created_at`, and the local weekday.
  - Halt naming: a conversation without a readable id is named by its store alone.
  - The restore paragraph includes Otis 1 Backups. "stay in the archive file" becomes "the archive file alone holds them".
  - Term kept: "the user message of a turn", the document's own.

## b) The rule per turn

1. The user message is the first message with role `user`. None: no change.
2. If it holds a `tool_result` block: no change.
3. String content becomes `[block, {type: "text", text: <the string>}]`.
4. Array content with a text block opening `<message_timestamp>` among the first two: no change.
5. Otherwise the block goes at index 1 after a `<context_window>` text block at index 0, else at index 0.
6. Only that message changes, built afresh. A second run changes nothing.

## c) Behaviours to test

- A string-content turn becomes two text blocks: the block, then the string.
- `[document, text]` becomes `[block, document, text]`.
- A turn with the block, first or second, is unchanged.
- A second run changes nothing.
- An Otis 1 shaped restore turn with string content gains the block. The archive is untouched.
- A record changed by the backfill alone is written, its original in the copy store; "not written" is stale.
- A turn whose first user message is `tool_result` blocks is unchanged.
- Europe/Berlin: a January turn gets `+01:00`, a July turn `+02:00`, whatever the run's date.
- A validator halt on a conversation without a readable id names only the store.

## d) Expected to fail by design

- "A user message whose content is a string is left as it is."
- "The restore backfills conversations and the meeting.": its Otis 1 half expects `kept_turn`'s string to stay bare.
- Possibly others expecting a bare string. The reports name none.
- Stale either way: "…and a record without a native fetch pair is not written." and "A record without a native fetch pair is not written."

## e) npx tsc

- Exit 0, no output.
- Not a test: 17 checks in a scratchpad bundle, Europe/Berlin, all passed.

## f) Not done

- Tests: the next raven's work.
- Otis 1's message order is not checked against the `otis_1` tag: no git.
