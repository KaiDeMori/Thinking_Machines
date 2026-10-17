# documentation/platform/data_and_storage.md

The behaviours below are the ones `documentation/platform/data_and_storage.md` states, in its words.

## Shorthands

- storage prefix: Every localStorage key and every IndexedDB database name starts with the storage prefix `otis_dio_`.
- storage seam: Every read and every write of stored data passes through one layer, the storage seam, in `src/storage/seam/`.
- vaulted: Which stored values are vaulted is defined in `Tasks/Notes/data_vaulting_map.md`.
- vault halt: When a vaulted value is present and cannot be read, the result is a vault halt: the application halts, writes nothing, and shows the storage failure notice.
- fallback: When an unvaulted value is malformed, the result is a fallback: the read answers its default.
- converter: The restore hands a version-1 archive to the converter, `convert_from_otis_1_backup` in `src/backup/otis_1_converter.ts`, the module that knows an Otis 1 shape: a pure function from the parsed archive and the picked Otis 1 user record to Otis 2 records and the conversion notice, without storage and without the DOM.
- ordinary restore path: The converted state takes the ordinary restore path: the store-set check, the validators, the conversion notice, the overwrite question, the one transaction.
- roster: The roster, `thinking_machines.users`, holds the Otis 1 user records.
- native fetch pair: A native fetch pair is a `server_tool_use` block with the tool name `web_fetch` and its `web_fetch_tool_result` block, matched by `tool_use_id`, in one assistant message.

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
- A native fetch pair becomes a custom fetch pair, as `drive_tool_loop` stores a call of the custom `web_fetch` and its result: the assistant message ends with a `tool_use` block with the same id, the tool name `web_fetch`, and the same input; the next message, from the user, holds a `tool_result` block for that id with the text the native tool seam gives for the result; the blocks after the pair continue in a new assistant message.
- A PDF source becomes `PDF content detected.`, as an error, and nothing of the PDF is kept.
- Every native fetch pair of a turn becomes a custom fetch pair.
- Several calls in a row and then their results become one assistant message ending with their `tool_use` blocks and one user message with their `tool_result` blocks.
- The upgrade handler of database version 2 moves every stored turn of every conversation and of the meeting.
- Every other block and every turn without a native fetch pair are left exactly as they are, and a record without a native fetch pair is not written.
- A pair of the custom `web_fetch` is left exactly as it is.
- A call without its result in the same message halts the upgrade as a vault halt does: the upgrade writes nothing, the version included, and the application shows the storage failure notice.
- A result without its call before it, a block between a call and its result, and a message that cannot be read each halt the upgrade the same way.

## Restoring an Otis 1 Backup

- The Backup is the only route by which data of Otis 1 enters Otis 2.
- Otis 2 reads the backup format version 2.
- `convert_from_otis_1_backup` is a pure function from the parsed archive and the picked Otis 1 user record to Otis 2 records and the conversion notice, without storage and without the DOM.
- The converted state takes the ordinary restore path: the store-set check, the validators, the conversion notice, the overwrite question, the one transaction.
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
