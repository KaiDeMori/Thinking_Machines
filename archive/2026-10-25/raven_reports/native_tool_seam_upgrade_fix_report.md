# Native tool seam: upgrade fix report

## a) Fixes

- A. `restore_from_backup_file` runs `move_native_fetch_pairs_of_archived_state` (`src/backup/archive_validation.ts`) after the store-set check, before the validators; it calls the handler's own `move_native_fetch_pairs_of_record`. A failure refuses the archive; nothing is written.
- B. `src/storage/native_fetch_pair_upgrade.ts` moves whole turns: `check_fetch_pairs` halts, `move_exchanges` closes an exchange only when no other server tool call is open, across a run of assistant messages.
- C. `failure_describing_the_record` adds `of the conversation "<id>"` or `of the meeting` to the move's message. `Record_validation_error` gained `detail`.
- D. `reply_text_of_transcript` joins the text blocks of every assistant message but the recall message.
- E. The handler creates `conversations_of_version_1` and `meetings_of_version_1` (`create_copy_store`, `src/storage/indexed_db.ts`) and puts the stored record there before each moved put. Restore support in `src/backup/persisted_state_transfer.ts` and `src/backup/archive_validation.ts`; Vaulted in `Tasks/Notes/data_vaulting_map.md`.
- F. `documentation/platform/data_and_storage.md`: version 2 subsection rewritten, three wordings fixed, "custom fetch pair" and "copy store" defined beside "native fetch pair".

## b) Choices

- Two copy stores: one store cannot key a conversation and the meeting in-line, and an out-of-line key is lost in the Backup (`getAll` takes values only), so the restore's `put` would throw. Each takes its own store's key path.
- The copy is the raw stored value, put through the seam.
- The Backup takes the copy stores: Terminology's Personal data, `persisted_state_transfer.ts` and the Manual's Backup all say every store. So the store-set check ignores them on both sides, archive validation uses their own store's validator, the restore empties one the archive lacks and leaves archived copies out of a database without them. Otherwise A's pre-raise Backup could not restore into an upgraded database.
- Halt: `The field "turns[2].messages[1].content[0]" of the conversation "<id>" is a web_fetch call (id "<call id>") without its web_fetch_tool_result anywhere in the turn.` The log reason has no id.
- `tool_use` blocks end the exchange's assistant message; a fetch inside `code_execution` follows that pair; `caller` is dropped.
- A result beyond a user message is brought forward, so only the three listed shapes halt.
- D's callers, each getting all of Otis's text of the turn: `compose_turn_html` (conversation page), `read_conversation` (history read tool), `scanned_texts_of` (search), `render_abbreviated_transcript` (sort proposal), `read_conversation_excerpt` (thinking visuals), `render_latest_reply` (meet-Otis), `format_all_meetings` (dev dump). None relied on the closing message; any turn with a tool round shows its text from before the call too.

## c) Behaviours to test

- A fetch call and its result in one assistant message become a custom fetch pair.
- Several fetch calls and then their results become one exchange.
- A fetch call whose result stands in the next assistant message is moved.
- Other server tool pairs keep place and order; none is split.
- A fetch made inside `code_execution` follows that pair, without `caller`.
- A result beyond a user message is brought forward.
- The `tool_use` keeps the id, `srvtoolu_` included, and the input.
- A PDF source becomes `PDF content detected.`, as an error.
- An unreadable message, a call with no result anywhere in the turn, a result without its call before it each halt the update.
- The halt names the conversation id or the meeting, and the turn index; the log holds no id.
- A halt writes nothing: version 1 stays, no copy store.
- A record without a native fetch pair is not written.
- Copy stores hold each changed record exactly as version 1 stored it, keyed as their own stores; unchanged records get none.
- A database created at version 2 has no copy stores.
- The restore moves archived conversations and the meeting; pre-version-2 and Otis 1 Backups land moved.
- A record the move cannot read refuses the archive; nothing changes.
- The store-set check counts a copy store on neither side; the restore fills, empties or leaves out copy stores as above.
- The move leaves a turn's reply text as it is.

## d) npx tsc

```
(no output)
exit=0
```

## e) Not done

- No test opened. Finding for the tests raven: cases in `tests/platform/data_and_storage.test.ts` that expect a halt on a block between call and result or a call among earlier results, the old "in the same message" messages, or one put per moved record are expected to fail.
- No live request. Unverified replays: interleaved server pairs, a `code_execution` fetch after its pair, a brought-forward result, a turn ending on a `tool_result`, a moved signed `thinking` block.
- `database_version` stays 1, so the handler never runs in the app.
- Self-check, outside the repository: `C:\Users\devboese\AppData\Local\Temp\claude\c--Users-devboese-Documents--dev-Thinking-Machines\f3b2c9c1-0ce6-4e88-922e-c09c41f03847\scratchpad\move_harness\run_move_harness.mjs` ran the real modules on fake-indexeddb: 42 checks, all passed.
- Reworded "the whole upgrade rolls back" in comments of `src/storage/indexed_db.ts` and `src/storage/seam/database_seam.ts`.
- `documentation/Terminology.md`, `Tasks/Notes/otis_2_update.md` unchanged. Nothing touched under `tests/`, `otis/`, `Milestones/`, `anthropic_experiments/`, nor `Status.md`, the Manual, the version line, the Otis version. No git. No `.realm.md` or `.intent.md` opened.
