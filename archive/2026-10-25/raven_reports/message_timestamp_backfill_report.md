# Message timestamp backfill — report

Not opened: `tests/`, the root `otis/`, any `.realm.md` or `.intent.md`.

## a) What changed

- `src/storage/native_fetch_pair_upgrade.ts`: the new function is `add_missing_message_timestamp_block`. Its helpers are `find_user_message_of_text_blocks` and `text_of_text_block`, and its constants are `message_timestamp_opening_tag` and `context_window_opening_tag`. `read_with_moved_turns` runs the move and then the backfill on each turn, in the same try, and sets `moved` when either one changed the turn. `Record_with_turns` gains `created_at`. Nothing renamed. LF kept.
- `src/backup/archive_validation.ts`, `src/backup/restore_backup.ts`: comments only, at the call. The restore gets the backfill through `move_native_fetch_pairs_of_record`, which keeps its name and signature. LF kept.
- `documentation/platform/data_and_storage.md`: the version 2 subsection gains the backfill as one paragraph and six bullets. The intro, the copy store sentence and the restore paragraph gain it too, and so do the storage seam sentence and the Otis 1 restore path. CRLF kept.
- `documentation/Terminology.md`: unchanged. No word changes.

## b) The rule per turn

1. After the move: `new Date(turn.created_at)`. An invalid time throws at `turns[i].created_at`, and the message names the record. This applies to every turn, including one that has the block.
2. The user message is the first message with role `user` whose content is a non-empty array of text blocks only. If there is none, the turn is unchanged.
3. If the text of either of its first two blocks starts with `<message_timestamp>`, the turn is unchanged.
4. Otherwise `render_message_timestamp_block(sent_at)` goes in at index 1 when the text of block 0 starts with `<context_window>`, and at index 0 otherwise.
5. A new message and a new content array are built. The stored record is untouched, and the record counts as changed.

## c) Behaviours to test

- No block: it comes first, `[block, text]`.
- A context window mark: the block comes second, `[mark, block, text]`.
- The block present, first or second: the turn is unchanged byte for byte, and the function returns the value it was given.
- A rather-not-say meeting turn `[label, note]` becomes `[block, label, note]`.
- A tool_result user message is the same object afterwards.
- An unreadable `created_at` halts with `The field "turns[i].created_at" of the conversation "<id>" is not a readable time (received "…")`, or "of the meeting". Nothing is written, copy stores included. The halt also happens when that turn has the block.
- For a record changed by the backfill alone, the copy store holds the original.
- The restore backfills conversations and the meeting. An unreadable `created_at` refuses the archive.
- A record changed by both the move and the backfill is put once into its store and once into its copy store.
- A user message whose content is a string is left as it is.
- Pin the time zone: 2026-10-16T23:30Z in Europe/Berlin gives `2026-10-17T01:30+02:00 Saturday`.

## d) npx tsc

- Exit 0, no output. It was exit 0 before the change too.
- Separately: a scratch bundle built outside the repo passed 17 checks of these cases in Node. This is not a test.

## e) Not done, and why

- Tests: they belong to the next raven.
- A missing or empty `created_at` halts earlier, in the turn validator, as before. That message does not name the record.
- A user message with string content gets no block. I did not check how Otis 1 stored the user message.
- The tags are local constants. Their originals in `src/otis/` are not exported, and that folder is outside my files.
- One deviation: I ran `git config core.autocrlf` once, read-only. I ran no other git command.
