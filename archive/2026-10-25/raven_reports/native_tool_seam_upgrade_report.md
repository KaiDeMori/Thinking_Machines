# Native tool seam: upgrade report

## a) What was built

- Not built: raising `database_version`. `src/storage/indexed_db.ts` declares `const database_version = 1; //MUST NEVER BE CHANGED BY AND AGENT!!`, and I left that line alone. Changing it to 2 turns on everything below. That line is Wally's.
- `src/storage/indexed_db.ts`: `Upgrade_handler`, `register_upgrade_handler`, and `run_version_change`. A fresh database gets its object stores. Stored data of an earlier version gets the handler of every version above it, chained, in the version-change transaction. A version without a handler is refused, as before. The opener records the first failure, aborts, and rejects with it.
- `src/storage/seam/database_seam.ts`: `run_upgrade_step`, the seam's handle over the version-change transaction.
- `src/storage/native_fetch_pair_upgrade.ts` (new): the handler for version 2 and `install_native_fetch_pair_upgrade_handler`. It reads every conversation and the meeting through their validators, moves the turns while reading, and writes back only the records that changed.
- `src/main.ts`: calls the install before the first open.
- `tests/platform/data_and_storage.test.ts` and its behaviours file: new section "The database version", 10 tests.
- `documentation/platform/data_and_storage.md`: new section "The database version", with a subsection on version 2. `documentation/Terminology.md` unchanged: no word changed.

## b) Choices

- The split. The API accepts a `tool_result` block only in the user message that follows its `tool_use`, so swapping blocks in place would trade one 400 for another. The assistant message ends at the `tool_use`, a user message holds the `tool_result`, and the rest continues in a new assistant message, as `drive_tool_loop` stores a custom pair. A turn's message count changes.
- A registry instead of an import. Importing the handler straight into the opener would create a 14-module import cycle across storage, diagnostics, anthropic and localisation. Instead, the opener holds a table that `src/main.ts` fills.
- The move runs inside the validator, so every halt is a `Storage_failure` with a field path and shows the storage failure notice. It halts on an unmatched or misordered pair, or on a message it cannot read. The document lists each case.
- Pairs are matched only within one assistant message. Several calls in a row, then their results, become one exchange.
- The new `tool_use` carries only type, id, tool name and input. Any stored `caller` is dropped.
- A moved record is written back in validator shape, as every `mutate_record` write is.
- Tests: a helper opens at version 2 and runs `run_version_change` as the opener does. Real fake-indexeddb; one call-through spy on `put` shows which records are written.

## c) Verification

- `npx tsc`: exit 0, no output.
- `npx vitest run tests/platform/data_and_storage.test.ts`: "Test Files  1 passed (1)", "Tests  41 passed (41)".
- Remaining failures: none.
- Mutation checks, each restored: the in-place swap failed 6 tests; writing back every record failed 1; a helper without the abort failed.

## d) Not done

- The version raise (see a). Until it is raised, the handler never runs in the app.
- The opener's own failure path at version 2 is not tested; the test helper copies it.
- Other test files that open the database were not run: the task names only changed test files, and the full suite needs Wally first.
- No live request. Still unknown: whether the API accepts a `tool_use` whose id starts with `srvtoolu_`; whether moved meeting turns replay without any web tool; and whether a moved call that ran inside `code_execution` replays.
- No git. Nothing changed under `otis/`, `Milestones/` or `anthropic_experiments/`, nor in `Status.md`, the Manual or the Otis version. I opened no `.realm.md` or `.intent.md` file.

## e) Surprises

- No upgrade handler existed. The only path refused any stored version, and `data_and_storage.md` did not mention the database version.
- The reply text of a moved turn changes. `reply_text_of_transcript` reads the closing assistant message, which after the move holds only the text after the last pair. Text written before a fetch disappears from the display of old turns.
- `Tasks/Notes/otis_2_update.md` decides that every update stores a backup first. That backup is not built, so the first upgrade would run without one.
- Meeting turns stored before step 4 may hold native `web_search` pairs, and meetings carry no `web_search`. Going by the experiment's 400, the API probably rejects those too. Outside this step.
