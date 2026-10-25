# Native tool seam: update dialog report

## a) What was built

- `src/database_version_check.ts` (new): `pass_database_version_check` reads the versions; `act_on_database_versions` (exported for tests) logs them and returns at once unless the stored version is lower. Then it renders the update notice, waits for "Now", makes the Backup, opens at `database_version`, removes the button.
- `src/main.ts`: awaits the check inside the existing `try`, before `load_custom_styles` and the router. `load_custom_styles` moved inside `if (application_root)`, so nothing opens the database first.
- `src/storage/indexed_db.ts`: `Database_versions`, `read_database_versions`, `open_personal_data_database_at_stored_version`, private `open_at_stored_version_without_creating`. The `database_version` line is untouched.
- `src/storage/seam/database_seam.ts`: `open_and_close_storage_database`.
- `src/backup/persisted_state_transfer.ts`: `Version_read_at`; `read_all_object_stores(read_at = "database_version")`.
- `src/backup/create_backup.ts`: `create_backup_download(parts = {})` passes `read_at` on. The Backup page's call is unchanged.
- `src/diagnostics/file_log.ts`: `log_version_check_event`.
- `src/localisation/UI_strings_contract.ts` and the three catalogs: the `update_notice` group.
- `documentation/experience/application_flow.md`: the check and notice in the journey diagram, a paragraph under The pages and the router, "Now" under the forward step.
- `documentation/platform/data_and_storage.md`: new subsection "The order of events at a version raise", before the version 2 subsection.

## b) Choices

- Stored version: an open without a version, as `read_stored_database_version` does. On a missing database that open would create one at version 1 with no stores, so its version-change step is aborted and the answer is none; version 0 also reads as none. Checked against fake-indexeddb in a scratch script.
- Backup: the Backup page's read opens at `database_version`, which would run the handler before the Backup. `create_backup_download({ read_at: "stored_version" })` reads at the stored version instead.
- The open goes through the seam, so a refusal reaches its halt and no new file names `open_personal_data_database`.
- Mechanism: a notice in the mount point before the router, like the one-tab sentence, applying theme, font and document language; "Now" is the forward step, via `place_forward_step`.
- A Backup failure is thrown on to the existing `catch` in `src/main.ts`, which shows the storage failure notice. `report_storage_failure` was not used: its message says a stored value must be repaired by hand.
- Keys: `update_notice.page_heading`, `storage_change`, `release_words` (placeholder), `backup_first`, `now` ("Now", "Jetzt", "Ahora").
- Log headers `version check · …`: `database version seen: stored 1, this build 2` (or `stored none`), on every start; `update notice shown`; `Backup handed to the browser: <file name>`; `Backup failed`; `database opened at version N`; `database open at version N failed`; `database version could not be read`. Failures carry a detail section.
- "Goes on to Home": the start goes on at `determine_initial_route`, as after any start.

## c) Behaviours to test

- Without a database, the stored version reads as none; the read creates nothing, and the first open then creates the database with its object stores.
- An equal version shows no update notice and goes on.
- A higher version shows no notice; the first open refuses it with the database upgrade notice.
- A lower version shows the update notice: heading, storage line, release words, backup line, in the interface language.
- The notice holds one button, the forward step "Now" ("Jetzt", "Ahora"), and no other fixed action.
- Until "Now" is pressed, the check does not resolve and the stored version is unchanged.
- "Now" is disabled once pressed.
- The Backup holds the records exactly as stored, and is handed over before the version changes.
- After it, the database is at `database_version`, the upgrade handlers ran, and the check resolves.
- A failed Backup rejects with its error; nothing is opened at `database_version`, nothing written.
- "Now" is removed after success and after failure.
- A failed open at the raised version halts as on any open.
- `open_personal_data_database_at_stored_version` runs no handler, and without a database fails and creates none.
- `read_all_object_stores()` and `create_backup_download()` without arguments read at `database_version`.
- One `version check` log entry per event.
- All three catalogs carry `update_notice`; the label table pairs it.

## d) npx tsc

`npx tsc` printed nothing. Exit code 0.

## e) Not done

- D: nothing in `src/` reads `otis_server_version.json`, and there is no "what's new" line. The only version shown is the Otis version, on the technical configuration page's last line. Nothing added.
- With `database_version` at 1 the notice cannot appear live; tests hand a raise to `act_on_database_versions`, and no handler runs through the check until a build is at 2.
- `release_words` is a bracketed placeholder in all three catalogs, for Wally to fill.
- `documentation/platform/technology.md` (Diagnostics log list) is untouched: not among the step's documents. `documentation/Terminology.md`: no word changed.
- No test was opened. Possible effects: the boundary check on `open_personal_data_database` (the new name appears only in files that already used it), and label table tests (five new pairs).

## f) Surprises

- The Edit tool rewrote nine CRLF files as LF. I restored CRLF on each.
- No `.realm.md` or `.intent.md` file was met.
