# Data and storage

Source folder: `src/storage/`.

Everything the app stores stays in the browser. Small values live in localStorage, everything else in IndexedDB. Every localStorage key and every IndexedDB database name starts with the storage prefix `otis_dio_`.

## The storage seam

The storage seam, in `src/storage/seam/`, is the one layer through which personal data is read and written: every localStorage entry the Backup takes and every record of the personal data database passes through it, and what the seam does with a value it cannot read, a halt or a fallback, is the vault map's to say. The seam validates the structured values on every read and on every write, so a structured value can only be written in a shape it can be read back in; a string preference is typed at its call sites and resolved on read. Three things live outside the seam on purpose: the Backup restore, which runs the archive through the seam's validators and then replaces the stores whole in one transaction; the diagnostics log database and the logging flag, which hold no personal data; and the console helpers.

## Unreadable stored values

- When a vaulted value is present and cannot be read, the result is a vault halt: the application halts, writes nothing, and shows the storage failure notice.
- When an unvaulted value is missing, the read answers its default.
- When an unvaulted value is malformed, the result is a fallback: the read answers its default.

Which stored values are vaulted is defined in `Tasks/Notes/data_vaulting_map.md`.

## The database version

The personal data database opens at `database_version`, a whole number in `src/storage/indexed_db.ts` that rises only when a stored shape changes. The version-change step of the open, `run_version_change`, gives a database that has never existed its object stores. Stored data of an earlier version receives the upgrade handler of every version above it, one after the other, in the version-change transaction, so the move lands whole together with the new version or not at all. `src/main.ts` registers the upgrade handlers, through `register_upgrade_handler`, before the first open.

- Stored data whose version lacks an upgrade handler is refused, and nothing is changed; the application shows the database upgrade notice.
- An upgrade handler reads and writes through the storage seam, `run_upgrade_step`, so every record it reads and every record it puts passes its validator.
- A record an upgrade handler cannot read or move halts the upgrade as a vault halt does: the upgrade writes nothing, the version included, and the application shows the storage failure notice.

### Database version 2: the native fetch pairs

The upgrade handler of database version 2, in `src/storage/native_fetch_pair_upgrade.ts`, runs on the first open of a build whose `database_version` is 2 over stored data of version 1. It moves every stored turn of every conversation and of the meeting once. A native fetch pair is a `server_tool_use` block with the tool name `web_fetch` and its `web_fetch_tool_result` block, matched by `tool_use_id`, in one assistant message. Every native fetch pair of a turn becomes a custom fetch pair, as `drive_tool_loop` stores a call of the custom `web_fetch` and its result:

- The assistant message ends with a `tool_use` block with the same id, the tool name `web_fetch`, and the same input.
- The next message, from the user, holds a `tool_result` block for that id: the text the native tool seam, `interpret_web_fetch_tool_result`, gives for the result, with its `is_error`. A PDF source becomes `PDF content detected.`, as an error, and nothing of the PDF is kept.
- The blocks after the pair continue in a new assistant message.

Several calls in a row and then their results become one assistant message ending with their `tool_use` blocks and one user message with their `tool_result` blocks. Every other block, a pair of the custom `web_fetch` among them, and every turn without a native fetch pair are left exactly as they are, and a record without a native fetch pair is not written. A call without its result in the same message, a result without its call before it, a block between a call and its result, a call among the results of earlier calls, and a message that cannot be read each halt the upgrade.

## Restoring an Otis 1 Backup

The Backup is the only route by which data of Otis 1 enters Otis 2. A Backup written by Otis 1 carries the backup format version 1 in its manifest; Otis 2 writes version 2 and reads both. The restore hands a version-1 archive to the converter, `convert_from_otis_1_backup` in `src/backup/otis_1_converter.ts`, the module that knows an Otis 1 shape: a pure function from the parsed archive and the picked Otis 1 user record to Otis 2 records and the conversion notice, without storage and without the DOM. The converted state takes the ordinary restore path: the store-set check, the validators, the conversion notice, the overwrite question, the one transaction.

- The roster, `thinking_machines.users`, holds the Otis 1 user records. The records with a username are offered, and the person picks one when there are several. The picked record's preferences become the preference entries; its conversations, categories, notebook, person information, meeting and custom styles become the records of the personal data database; the tool results of its kept turns and the whole usage ledger come with them; the technical configuration entries are carried as they are. Nothing of the other Otis 1 user records is restored.
- A turn that never received its reply, or ended in a failure, is deleted; the conversion notice counts them per conversation.
- A conversation whose intent id Otis 2 does not know continues as `discuss`; the conversion notice names the conversation and the question it continues from, and carries the original id in its data.
- A prompt typed and never sent is not carried; the conversion notice shows its text.
- The onboarding completion flag is set when Otis 1 showed the person Home; an onboarding left unfinished resumes at its step.
- The API key never crosses; the person enters it in Otis 2.

An archive of format version 1 without the roster is refused with a sentence that says so, and nothing is changed.
