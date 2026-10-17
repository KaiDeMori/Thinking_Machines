# Data and storage

Source folder: `src/storage/`.

Everything the app stores stays in the browser. Small values live in localStorage, everything else in IndexedDB. Every localStorage key and every IndexedDB database name starts with the storage prefix `otis_dio_`.

## The storage seam

The storage seam, in `src/storage/seam/`, is the one layer through which personal data is read and written: every localStorage entry the Backup takes and every record of the personal data database passes through it, and what the seam does with a value it cannot read, a halt or a fallback, is the vault map's to say. The seam validates the structured values on every read and on every write, so a structured value can only be written in a shape it can be read back in; a string preference is typed at its call sites and resolved on read. Three things live outside the seam on purpose: the Backup restore, which moves the native fetch pairs of the archive and backfills the message timestamp of its turns (Database version 2: the native fetch pairs and the backfill), runs the archive through the seam's validators, and then replaces the stores whole in one transaction; the diagnostics log database and the logging flag, which hold no personal data; and the console helpers.

## Unreadable stored values

- When a vaulted value is present and cannot be read, the result is a vault halt: the application halts, writes nothing, and shows the storage failure notice.
- When an unvaulted value is missing, the read answers its default.
- When an unvaulted value is malformed, the result is a fallback: the read answers its default.

Which stored values are vaulted is defined in `Tasks/Notes/data_vaulting_map.md`.

## The database version

The personal data database opens at `database_version`, a whole number in `src/storage/indexed_db.ts` that rises only when a stored shape changes. The version-change step of the open, `run_version_change`, gives a database that has never existed its object stores. Stored data of an earlier version receives the upgrade handler of every version above it, one after the other, in the version-change transaction, so the move lands whole together with the new version or not at all. `src/main.ts` registers the upgrade handlers, through `register_upgrade_handler`, before the first open.

- Stored data is refused when a version above its own, up to the opened version, has no upgrade handler: nothing is changed, and the application shows the database upgrade notice.
- An upgrade handler receives the version-change transaction, `upgrade_transaction`. The handler of version 2 creates its copy stores on it and reads and writes every record through the storage seam, `run_upgrade_step`, so every record it reads and every record it puts passes its validator.
- A record an upgrade handler cannot read or move halts the update as a vault halt does: nothing is written, the version and every object store the handler created included, and the application shows the storage failure notice.

### The order of events at a version raise

A release whose `database_version` is above the version the browser holds raises the version of the personal data database. Before anything opens the database, `src/main.ts` awaits the version check, `pass_database_version_check` in `src/database_version_check.ts`:

1. The check reads the stored version, `read_database_versions`, through an open without a version, and closes it. That open reads no record, and on a database that does not exist its version-change step is aborted, so the read creates nothing. A read that fails ends the start at the storage failure notice.
2. No database, a fresh install, and a stored version equal to `database_version` go on to the first open of the start, which creates or opens the database as on any start. A stored version above `database_version` goes on as well, and the first open refuses it with the database upgrade notice.
3. A stored version below `database_version` shows the update notice, and the start waits for its one button, "Now". Nothing opens the database at `database_version` before it is pressed.
4. "Now" makes the Backup through `create_backup_download`, the function the Backup page calls. Here it reads the database at its stored version, `open_personal_data_database_at_stored_version`, so no upgrade handler runs before the Backup, and the archive holds the records as the earlier build stored them. The archive is handed to the browser as a download; whether the file lands on disk is outside what the app can know. The upgrade handler of database version 2 keeps every record it changes in its copy stores.
5. Once the archive is handed to the browser, the check opens the database at `database_version` through the seam, `open_and_close_storage_database`. The upgrade handlers run in the version-change step of that open, and the start goes on at the initial route.
6. A Backup that fails halts the application with the storage failure notice: nothing is opened at `database_version`, and nothing is written. An open at the raised version that fails halts as on any open: the database upgrade notice for a refused upgrade, the storage failure notice otherwise.

The diagnostics log holds an entry for each event, headed `version check`: the version seen on every start, the stored one or none beside the version of this build; the update notice shown; the Backup handed to the browser, with its file name, or the Backup failed, with the error; the database opened at the raised version, or the open failed, with the error; and a read of the version that failed, with the error.

### Database version 2: the native fetch pairs and the backfill

The upgrade handler of database version 2, in `src/storage/native_fetch_pair_upgrade.ts`, runs on the first open of a build whose `database_version` is 2 over stored data of version 1. It moves every stored turn of every conversation and of the meeting once and, in the same pass, backfills the message timestamp of every turn stored without it.

A native fetch pair is a `server_tool_use` block with the tool name `web_fetch` and its `web_fetch_tool_result` block, matched by `tool_use_id`. A custom fetch pair is a `tool_use` block with the tool name `web_fetch` at the end of an assistant message and the `tool_result` block for its id in the next message, from the user, as `drive_tool_loop` stores a call of the custom `web_fetch` and its result. The move turns every native fetch pair of a turn into a custom fetch pair:

- The `tool_use` block keeps the call's id, with its `srvtoolu_` prefix, and its input; it carries the tool name `web_fetch` and no `caller`.
- The `tool_result` block holds the text the native tool seam, `interpret_web_fetch_tool_result`, gives for the result, with its `is_error`. A PDF source becomes `PDF content detected.`, as an error, and nothing of the PDF is kept in the moved record; the copy store holds the record as version 1 stored it.
- Calls and their results gather into an exchange. An exchange starts at a fetch call and closes after the first block at which each of its calls has its result and no other server tool call is open, or at the end of the run of assistant messages it stands in.
- A closed exchange becomes an assistant message with the blocks gathered since the last exchange and then the `tool_use` blocks in the order of the calls, and a user message with the `tool_result` blocks in the order of the results. The blocks after it continue in a new assistant message.

The move turns these shapes into custom fetch pairs:

- A fetch call and its result in one assistant message.
- Several fetch calls and then their results in one assistant message, one pair after the other or in parallel.
- A fetch call whose result stands in the next assistant message, as `drive_tool_loop` stores a `pause_turn` continuation.
- A fetch pair among the pairs of other server tools, `web_search` and `code_execution`: their blocks keep their place and their order in the assistant message, and the user message of an exchange splits none of their pairs.
- A fetch call made from inside `code_execution`, with a `caller` other than `direct`: moved the same way, so its `tool_use` follows the `code_execution` pair it was made in.
- A fetch call whose result stands beyond a user message, a shape `drive_tool_loop` does not store: the result is brought forward into the exchange of its call.

These shapes halt the update:

- A message the move cannot read.
- A fetch call with no result anywhere in the turn.
- A fetch result without its call before it in the turn.

The halt names the record in the message the storage failure notice shows, as does a halt at a field the record's validator cannot read: the conversation by its id, or the meeting, and the turn by its index in the field path, such as `turns[2]`. A conversation without a readable id is named by its store alone. The diagnostics log holds the store, the field path and the reason, without the id.

Every other block, a custom fetch pair among them, keeps its order. The move leaves an assistant message without a native fetch block that stands outside an exchange, every user message, and every turn without a native fetch pair exactly as they are. It leaves the reply text of a turn as it is: `reply_text_of_transcript` gathers the text blocks of every assistant message of the turn, in order.

In the same pass over each turn, after the move, the handler runs the backfill, `add_missing_message_timestamp_block`: the user message of every turn stored without the message timestamp gains the block, a user message whose content is a string among them.

- The user message of a turn is the first message from the user in the turn, whatever its content: a string, the shape of a prompt in Otis 1 and in Otis 2 before the message timestamp, or blocks, a `document` block among them. A user message that holds a `tool_result` block is never it, and a turn whose first message from the user holds one is left as it is.
- The user message lacks the block when its content is a string, or when neither of its first two blocks is a text block whose text starts with `<message_timestamp>`. A user message that carries the block is left exactly as it is.
- The block is rendered by `render_message_timestamp_block` from the turn's `created_at`, in the time zone the browser has when the upgrade handler runs: the UTC offset that zone has at the instant of `created_at`, and the local weekday of that instant. A turn of July that the upgrade handler backfills in Berlin in November carries `+02:00`.
- The block goes where `compose_new_user_message` puts it: right after the context window mark when the message opens with one, and first otherwise, ahead of a `document` block. A string becomes the block and then one text block holding the string, the shape `compose_new_user_message` builds. The rather-not-say turn's message gets it ahead of its label and its note.
- The user message gains the block and nothing else, and every other message of the turn is left exactly as it is.
- A turn whose `created_at` is not a readable time halts the update, a turn whose user message carries the block among them. The halt names the record and the turn as a halt of the move does, with the field path of the `created_at`, such as `turns[2].created_at`, and nothing is written.

The copy stores, `conversations_of_version_1` and `meetings_of_version_1`, hold every record the handler changes, exactly as version 1 stored it. The handler creates them in the version-change transaction, one for each store it moves and keyed as that store, and puts a record into its copy store before it puts the changed record back: once for a record the move and the backfill both change, and not at all for a record neither changes. Nothing in the app reads them; they are for a repair by hand. A database created at version 2 has none.

The restore of a Backup runs the same move and the same backfill, `move_native_fetch_pairs_of_record`, over the archived conversations and the archived meeting, after the store-set check and before the validators, so a Backup from before version 2 and an Otis 1 Backup land moved, and every turn of a Backup from before the message timestamp, an Otis 1 Backup among them, lands with it, rendered as the upgrade handler renders it, in the time zone the browser has at the time of the restore. A record the move or the backfill cannot read refuses the archive with the message of the halt, which names the record, and nothing is restored or changed. The Backup takes the copy stores as it takes every object store. The store-set check counts a copy store on neither side, and the validators read a copy store with the validator of its own store. The restore fills the copy stores of the database from the archive and empties a copy store the archive lacks; the copies of an archive restored into a database without copy stores are not written, and the archive file alone holds them.

## Restoring an Otis 1 Backup

The Backup is the only route by which data of Otis 1 enters Otis 2. A Backup written by Otis 1 carries the backup format version 1 in its manifest; Otis 2 writes version 2 and reads both. The restore hands a version-1 archive to the converter, `convert_from_otis_1_backup` in `src/backup/otis_1_converter.ts`, the module that knows an Otis 1 shape: a pure function from the parsed archive and the picked Otis 1 user record to Otis 2 records and the conversion notice, without storage and without the DOM. The converted state takes the ordinary restore path: the store-set check, the move and the backfill of database version 2, the validators, the conversion notice, the overwrite question, the one transaction.

- The roster, `thinking_machines.users`, holds the Otis 1 user records. The records with a username are offered, and the person picks one when there are several. The picked record's preferences become the preference entries; its conversations, categories, notebook, person information, meeting and custom styles become the records of the personal data database; the tool results of its kept turns and the whole usage ledger come with them; the technical configuration entries are carried as they are. Nothing of the other Otis 1 user records is restored.
- A turn that never received its reply, or ended in a failure, is deleted; the conversion notice counts them per conversation.
- A conversation whose intent id Otis 2 does not know continues as `discuss`; the conversion notice names the conversation and the question it continues from, and carries the original id in its data.
- A prompt typed and never sent is not carried; the conversion notice shows its text.
- The onboarding completion flag is set when Otis 1 showed the person Home; an onboarding left unfinished resumes at its step.
- The API key never crosses; the person enters it in Otis 2.

An archive of format version 1 without the roster is refused with a sentence that says so, and nothing is changed.
