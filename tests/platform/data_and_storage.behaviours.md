# documentation/platform/data_and_storage.md

The behaviours below are the ones `documentation/platform/data_and_storage.md` states, in its words.

## Shorthands

- storage prefix: Every localStorage key and every IndexedDB database name starts with the storage prefix `otis_dio_`.
- storage seam: Every read and every write of stored data passes through one layer, the storage seam, in `src/storage/seam/`.
- vaulted: Which stored values are vaulted is defined in `Tasks/Notes/data_vaulting_map.md`.
- vault halt: When a vaulted value is present and cannot be read, the result is a vault halt: the application halts, writes nothing, and shows the storage failure notice.
- fallback: When an unvaulted value is malformed, the result is a fallback: the read answers its default.
- converter: The restore hands a version-1 archive to the converter, `convert_from_otis_1_backup` in `src/backup/otis_1_converter.ts`, the module that knows an Otis 1 shape: a pure function from the parsed archive and the picked Otis 1 user record to Otis 2 records and the conversion notice, without storage and without the DOM.
- ordinary restore path: The converted state takes the ordinary restore path: the store-set check, the move of database version 2, the validators, the conversion notice, the overwrite question, the one transaction.
- roster: The roster, `thinking_machines.users`, holds the Otis 1 user records.
- native fetch pair: A native fetch pair is a `server_tool_use` block with the tool name `web_fetch` and its `web_fetch_tool_result` block, matched by `tool_use_id`.
- custom fetch pair: A custom fetch pair is a `tool_use` block with the tool name `web_fetch` at the end of an assistant message and the `tool_result` block for its id in the next message, from the user, as `drive_tool_loop` stores a call of the custom `web_fetch` and its result.
- exchange: Calls and their results gather into an exchange. An exchange starts at a fetch call and closes after the first block at which each of its calls has its result and no other server tool call is open, or at the end of the run of assistant messages it stands in.
- copy store: The copy stores, `conversations_of_version_1` and `meetings_of_version_1`, hold every record the handler changes, exactly as version 1 stored it.

## Data and storage

- Every localStorage key starts with the storage prefix `otis_dio_`.
- Every IndexedDB database name starts with the storage prefix `otis_dio_`.

## The storage seam

- Every read of stored data passes through one layer, the storage seam, in `src/storage/seam/`.
- Every write of stored data passes through one layer, the storage seam, in `src/storage/seam/`.
- The storage seam checks every value on every read.
- The storage seam checks every value on every write, so a value can only be written in a shape it can be read back in.
- A stored turn keeps its request size when its conversation is written again, and a turn stored without a request size stays without one.

## Unreadable stored values

- When a vaulted value is present and cannot be read, the result is a vault halt: the application halts, writes nothing, and shows the storage failure notice.
- When an unvaulted value is missing, the read answers its default.
- When an unvaulted value is malformed, the result is a fallback: the read answers its default.

## The database version

- Stored data whose version lacks an upgrade handler is refused, and nothing is changed.
- Without a database, the stored version reads as none; the read creates nothing, and the first open then creates the database with its object stores.
- An equal version shows no update notice and goes on.
- A higher version shows no notice; the first open refuses it with the database upgrade notice.
- The Backup holds the records exactly as stored, and is handed over before the version changes.
- After it, the database is at `database_version`, the upgrade handlers ran, and the check resolves.
- A failed Backup rejects with its error; nothing is opened at `database_version`, nothing written.
- A failed open at the raised version halts as on any open.
- `open_personal_data_database_at_stored_version` runs no handler, and without a database fails and creates none.
- `read_all_object_stores()` and `create_backup_download()` without arguments read at `database_version`.
- One `version check` log entry per event.
- A native fetch pair becomes a custom fetch pair, as `drive_tool_loop` stores a call of the custom `web_fetch` and its result: the assistant message ends with a `tool_use` block with the same id, the tool name `web_fetch`, and the same input; the next message, from the user, holds a `tool_result` block for that id with the text the native tool seam gives for the result; the blocks after the pair continue in a new assistant message.
- A PDF source becomes `PDF content detected.`, as an error.
- Every native fetch pair of a turn becomes a custom fetch pair.
- Several calls in a row and then their results become one assistant message ending with their `tool_use` blocks and one user message with their `tool_result` blocks.
- The upgrade handler of database version 2 moves every stored turn of every conversation and of the meeting.
- Every other block and every turn without a native fetch pair are left exactly as they are, and a record without a native fetch pair is not written.
- A pair of the custom `web_fetch` is left exactly as it is.
- A fetch call and its result in one assistant message become a custom fetch pair.
- Several fetch calls and then their results become one exchange.
- A fetch call whose result stands in the next assistant message is moved.
- Other server tool pairs keep place and order; none is split.
- A fetch made inside `code_execution` follows that pair, without `caller`.
- A result beyond a user message is brought forward.
- The `tool_use` keeps the id, `srvtoolu_` included, and the input.
- The `tool_result` block holds the text the native tool seam, `interpret_web_fetch_tool_result`, gives for the result, with its `is_error`.
- An unreadable message, a call with no result anywhere in the turn, a result without its call before it each halt the update.
- The halt names the conversation id or the meeting, and the turn index; the log holds no id.
- A halt writes nothing: version 1 stays, no copy store.
- A record without a native fetch pair is not written.
- Copy stores hold each changed record exactly as version 1 stored it, keyed as their own stores; unchanged records get none.
- A database created at version 2 has no copy stores.
- The restore moves archived conversations and the meeting; pre-version-2 and Otis 1 Backups land moved.
- A record the move cannot read refuses the archive; nothing changes.
- The store-set check counts a copy store on neither side; the restore fills, empties or leaves out copy stores as above.
- The validators read a copy store with the validator of its own store.
- The Backup takes the copy stores as it takes every object store.
- The move leaves a turn's reply text as it is.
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
- A turn whose `created_at` is not a readable time halts the update; the halt names the record and the turn as a halt of the move does, with the field path of the `created_at`, and nothing is written.

## Restoring an Otis 1 Backup

- The Backup is the only route by which data of Otis 1 enters Otis 2.
- Otis 2 reads the backup format version 2.
- `convert_from_otis_1_backup` is a pure function from the parsed archive and the picked Otis 1 user record to Otis 2 records and the conversion notice, without storage and without the DOM.
- The converted state takes the ordinary restore path: the store-set check, the move of database version 2, the validators, the conversion notice, the overwrite question, the one transaction.
- When there are several Otis 1 user records with a username, the person picks one.
- The picked record's conversations become the records of the personal data database.
- The picked record's categories become the records of the personal data database.
- The picked record's notebook becomes the records of the personal data database.
- The picked record's person information becomes the records of the personal data database.
- The picked record's meeting and custom styles become the records of the personal data database.
- The tool results of the picked record's kept turns come with the records of the personal data database.
- The whole usage ledger comes with the records of the personal data database.
- A turn that never received its reply is deleted.
- A turn that ended in a failure is deleted.
- The conversion notice counts the deleted turns per conversation.
- A conversation whose intent id Otis 2 does not know continues as `discuss`.
- For a conversation whose intent id Otis 2 does not know, the conversion notice names the conversation with the original id.
- A prompt typed and never sent is not carried; the conversion notice shows its text.
- An onboarding left unfinished resumes at its step.
- The API key never crosses; the person enters it in Otis 2.
- An archive of format version 1 without the roster is refused with a sentence that says so, and nothing is changed.
