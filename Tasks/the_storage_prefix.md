# The storage prefix

The specification of this plan is the step "The storage prefix" in `Milestones/one_install_one_person.milestone.md`, together with that file's chapters Terminology, Facts, Decisions, and Out of scope. Its decisions are closed. This plan names the code before the change where it has to, and is one of the files in which the working title may appear.

## Design

### The storage prefix as one constant

A new module, `src/storage/storage_prefix.ts`, exports one constant:

- `storage_prefix`, the string `"otis_dio_"`.

Every storage key and every database name of the app is built from `storage_prefix` with a template literal, for example `` `${storage_prefix}users` ``. The Backup and `tabula_rasa` select by `storage_prefix` as well. A later generation therefore changes its prefix in one place.

The module holds a comment that states: every storage key and every database name of Otis 2 starts with this prefix; the Backup and `tabula_rasa` select what Otis 2 owns by this prefix alone, because the HTTP origin serves more than Otis 2.

The module contains no storage identifier, not even in a comment: not `localStorage`, `sessionStorage`, `indexedDB`, and no `IDB` type name. The seam boundary check (`tests/storage/seam_boundary.test.ts`) reads every file under `src/` as text, and `src/storage/storage_prefix.ts` is outside the seam and outside its allowlist.

### Storage names after the step

The constant names stay as they are unless stated otherwise. Only their values change.

localStorage keys:

- `users_storage_key` (`src/storage/user_store.ts`): `"otis_dio_users"`.
- `current_user_id_storage_key` (`src/storage/user_store.ts`): `"otis_dio_current_user_id"`.
- `usage_records_storage_key` (`src/storage/usage_records_store.ts`): `"otis_dio_usage_records"`.
- `session_state_key_prefix` (`src/storage/session_state_store.ts`): `"otis_dio_session_state."`. A session state key is `otis_dio_session_state.` followed by the `user_id`.
- `unsent_prompts_key_prefix` (`src/storage/unsent_prompt_store.ts`): `"otis_dio_unsent_prompts."`. An unsent prompts key is `otis_dio_unsent_prompts.` followed by the `user_id`.
- `anthropic_api_key_storage_key` (`src/storage/technical_config_storage.ts`): `"otis_dio_anthropic_api_key"`.
- `API_key_removal_flag_storage_key` (`src/storage/technical_config_storage.ts`): `"otis_dio_API_key_removal_flag"`.
- `cache_enabled_storage_key` (`src/storage/technical_config_storage.ts`): `"otis_dio_cache_enabled"`.
- `cache_TTL_storage_key` (`src/storage/technical_config_storage.ts`): `"otis_dio_cache_TTL"`.
- `otis_model_storage_key` (`src/storage/technical_config_storage.ts`): `"otis_dio_otis_model"`.
- `otis_reasoning_effort_storage_key` (`src/storage/technical_config_storage.ts`): `"otis_dio_otis_reasoning_effort"`.
- `model_selection_revealed_storage_key` (`src/storage/technical_config_storage.ts`): `"otis_dio_model_selection_revealed"`.
- `logging_enabled_storage_key` (`src/diagnostics/otis_log.ts`): `"otis_dio_logging_enabled"`. The constant becomes exported, because the Backup excludes it by name.
- The dev gallery's key prefix: `"otis_dio_thinking_visuals_gallery/settings/"`. A gallery key is this prefix followed by `<world_id>/<style_id>`, built by `settings_storage_key` as before.

sessionStorage key:

- `onboarding_user_id_storage_key` (`src/storage/user_store.ts`): `"otis_dio_onboarding_user_id"`.

Database names:

- The personal data database: `"otis_dio_personal_data"`. The module-local constant `database_name` in `src/storage/indexed_db.ts` is renamed `personal_data_database_name`. `database_version` stays 1 and is not touched.
- The log database: `log_database_name` (`src/diagnostics/browser_log_store.ts`) is `"otis_dio_log"`. `log_database_version` stays 1.

The gallery's key prefix moves out of `src/dev/thinking_visuals_gallery.ts` into a new module, `src/dev/gallery_settings_storage_prefix.ts`, which exports `gallery_settings_storage_prefix`. `src/dev/thinking_visuals_gallery.ts` imports it, deletes its local `settings_storage_prefix`, and `settings_storage_key` returns `` `${gallery_settings_storage_prefix}${world_id}/${style_id}` ``. The move is needed because the Backup must name the prefix, and `src/dev/thinking_visuals_gallery.ts` cannot be imported by the app: it runs `require_element` at module load, which throws outside the gallery page. The new module has no side effects and follows the pattern of `src/dev/file_log_route.ts`, which `src/diagnostics/file_log.ts` imports.

### The renamed opener

`open_thinking_machines_database` (`src/storage/indexed_db.ts`) is renamed `open_personal_data_database`. Its body is unchanged apart from the database name constant; `read_stored_database_version` uses `personal_data_database_name` as well. Every call site is renamed:

- `open_storage_database` (`src/storage/seam/database_seam.ts`), and the import at the top of that file.
- `read_all_object_stores`, `read_live_object_store_names`, and `replace_all_object_stores` (`src/backup/persisted_state_transfer.ts`), and the import at the top of that file.
- `read_all_notebooks` and `read_all_person_information` (`src/dev/notebook_dump_console_helper.ts`), and the import at the top of that file.
- `read_all_meetings` (`src/dev/meeting_dump_console_helper.ts`), and the import at the top of that file.

After the rename, the text `open_thinking_machines_database` exists in no file under `src/`. The text `open_personal_data_database` exists only in `src/storage/indexed_db.ts`, `src/storage/seam/database_seam.ts`, `src/backup/persisted_state_transfer.ts`, `src/dev/notebook_dump_console_helper.ts`, and `src/dev/meeting_dump_console_helper.ts`, all of them inside the seam or its allowlist.

### What the Backup takes and what a restore writes

In `src/backup/persisted_state_transfer.ts`:

- `backed_up_local_storage_prefix` is deleted. `is_backed_up_local_storage_key` tests `key.startsWith(storage_prefix)`.
- `local_storage_keys_left_alone` holds three exact keys: `anthropic_api_key_storage_key`, `API_key_removal_flag_storage_key`, and `logging_enabled_storage_key` (imported from `../diagnostics/otis_log`).
- A new constant, `local_storage_key_prefixes_left_alone: readonly string[]`, holds `gallery_settings_storage_prefix` (imported from `../dev/gallery_settings_storage_prefix`). The gallery's keys are a group matched by prefix, not a single key.
- `is_backed_up_local_storage_key(key)` returns `true` exactly when the key starts with `storage_prefix`, is not in `local_storage_keys_left_alone`, and starts with no entry of `local_storage_key_prefixes_left_alone`.

`is_backed_up_local_storage_key` governs both directions, unchanged in structure:

- `read_backed_up_local_storage` takes every live key it accepts, as its raw string.
- `replace_backed_up_local_storage` removes every live key it accepts, then writes only the keys of the archive it accepts. The API key, the API key removal flag, the logging flag, every gallery key, and every key without the prefix keep their live values. An archive entry under one of these keys is not written.

The object stores are unchanged: `read_all_object_stores` reads every store of the personal data database, and `replace_all_object_stores` clears and refills every store in one transaction. The log database stays outside the Backup, because the Backup reads only the database `open_personal_data_database` opens.

The restore's validation follows the new values without an edit. `src/backup/archive_validation.ts` selects validators through the imported constants `users_storage_key` and `usage_records_storage_key` (exact key, `JSON_entry_validators`) and `session_state_key_prefix` and `unsent_prompts_key_prefix` (key prefix, `JSON_entry_validator_for`). An archive entry under a `thinking_machines.` key matches no validator, passes validation, and is then not written, because `replace_backed_up_local_storage` does not accept it.

Consequence: an archive written before this step restores its object stores, since their names are unchanged, and none of its localStorage entries. Otis 2 has no release (`Status.md`, Release of Otis 2), and restoring an Otis 1 Backup is the converter's work, so nothing handles these keys.

### `tabula_rasa`

`tabula_rasa` (`src/dev/storage_reset_console_helper.ts`) reaches only storage that carries the prefix. It imports `storage_prefix` from `../storage/storage_prefix`. Its behaviour, in order:

1. It asks `confirm` with exactly this text: "Delete every localStorage entry and every IndexedDB database whose name starts with otis_dio_? This cannot be undone." The text is built as a template literal around `storage_prefix`. On `false`, it logs `Cancelled` with `console.log`, changes nothing, and returns.
2. It collects every localStorage key that starts with `storage_prefix` into an array first, then removes each collected key with `localStorage.removeItem`. Collecting first is required, because removing an item while iterating `localStorage.key(index)` shifts the indices. `localStorage.clear()` is no longer called. A key without the prefix is not touched. It logs `` `✓ ${removed_key_count} localStorage entries removed` `` with `console.log`.
3. It calls `indexedDB.databases()` and deletes every listed database whose `name` starts with `storage_prefix`, one after another. Each deletion is awaited: a helper wraps `indexedDB.deleteDatabase(name)` in a promise that resolves on `success` and rejects on `error`. On `blocked`, it logs `` `Deletion of ${name} is blocked by an open connection; it completes once that connection closes.` `` with `console.warn` and keeps waiting. A failed deletion is logged with `console.error`, passing `` `Error deleting IndexedDB database ${name}:` `` and the error, and the loop continues with the next database. A database without the prefix or without a `name` is not touched. After the loop, it logs `` `✓ ${deleted_database_count} IndexedDB databases deleted` `` with `console.log`, where the count is the number of deletions that succeeded. When `indexedDB.databases()` itself rejects, it logs `console.error("Error listing IndexedDB databases:", error)` and skips the deletions.
4. It logs `tabula_rasa complete` with `console.log`.

`tabula_rasa` does not touch sessionStorage. `onboarding_user_id` is removed on every boot by `clear_onboarding_user_id`.

A comment above `tabula_rasa` states its reach: only localStorage keys and IndexedDB databases whose names start with the storage prefix, because Otis 2 owns only the storage that carries its prefix and the HTTP origin serves more than Otis 2.

`install_storage_reset_console_helper` and its call in `src/main.ts` stay as they are; `tabula_rasa` stays installed in every build.

The log database closes its connection on `versionchange` (`open_log_database`), so its deletion is not blocked by the app itself. The seam and the dev dump helpers close the personal data database after each operation.

### The package name and the site URL

- `package.json`: `name` is `"otis_dio"`.
- `package-lock.json` is regenerated with `npm install --package-lock-only` after `package.json` has changed, never edited by hand. The expected change is the two `name` fields, the top-level one and the one of the root package under `packages[""]`, both `"otis_dio"`.
- `default_site_url` (`src/site_metadata/site_metadata.ts`) is `"https://peopleoftheprompt.org/Otis_Dio/"`.

### Code comments

Every comment that names a storage name or the reach of the Backup, after the step:

- `src/backup/persisted_state_transfer.ts`, the module docblock: both directions enumerate storage at runtime; the Backup takes every localStorage key that carries the storage prefix, except the keys and key prefixes left alone, and every object store of the personal data database, whole; a store or key added later is carried without this module knowing about it.
- `src/backup/persisted_state_transfer.ts`, the comment above `local_storage_keys_left_alone`: these keys are never part of an archive and are untouched by a restore; the API key and the API key removal flag describe this install's API key, and the logging flag describes this browser's console.
- `src/backup/persisted_state_transfer.ts`, a new comment above `local_storage_key_prefixes_left_alone`: the dev gallery's tuned settings, one key per world and style, are outside the Backup by decision and matched by their prefix.
- `src/diagnostics/otis_log.ts`, a new comment above `logging_enabled_storage_key`: the flag carries the storage prefix and is outside the Backup, because it concerns this browser's console.
- `src/diagnostics/browser_log_store.ts`, the comment above `log_database_name`: a database of its own, apart from the personal data database; the log is diagnostics and is never backed up or restored.
- `src/dev/gallery_settings_storage_prefix.ts`, a comment above `gallery_settings_storage_prefix`: the gallery keeps its tuned settings per world and style under this prefix; the keys carry the storage prefix like every key of Otis 2, and the Backup leaves them out by decision.
- `src/dev/thinking_visuals_gallery.ts`: the existing comment above the deleted `settings_storage_prefix` ("A world is a category, never a scene by itself: …") stays in the gallery, moved above `settings_storage_key`, with its wording unchanged.
- `src/dev/storage_reset_console_helper.ts`: the new comment above `tabula_rasa` described under `tabula_rasa`.
- `src/storage/storage_prefix.ts`: the comment described under The storage prefix as one constant.

No other comment under `src/` names a storage name or the reach of the Backup. The comment in `open_log_database` that names "the storage reset" stays true, because `tabula_rasa` deletes `otis_dio_log`.

### The working title

After the implementation steps, a case-insensitive search for the working title (`thinking_machines`, `thinking machines`, `thinking-machines`, `thinkingmachines`) finds nothing under `src/`, in `package.json`, or in `package-lock.json`. The remaining occurrences are in `Milestones/one_install_one_person.milestone.md` and this plan, which may keep them, and in the files the documentation phase edits (section Documentation). `I_gotta_write_this_down.md` and the folder `_commit_analysis/` carry it too; both are listed in `.gitignore`, so they are outside the repository's files and are not edited. `archive/`, `node_modules/`, `dist/`, and `chrome_user_profile/` are not searched and not edited. `tests/` is not searched in this step; the step "Test reconciliation" owns it.

### Dev storage under the old names

After this step, the storage on localhost under the old names (`thinking_machines.` keys, the databases `thinking_machines` and `thinking_machines_log`, and the unprefixed `otis_logging_enabled` and `thinking_visuals_gallery/settings/` keys) is cleared by hand once. `tabula_rasa` does not reach it.

## Implementation steps

Every step ends with this gate: `npx tsc` reports no error in any file under `src/` or in `vite.config.ts`. `tsconfig.json` includes `tests/`, so a step can make `tsc` report errors in files under `tests/`. Those errors are listed in the step's report, file and message, and not fixed. No step opens, edits, or searches a file under `tests/` or under `documentation/`. No step runs the test suite, a build, or a server.

1. Add the storage prefix and prefix the stores' keys.
   - Add `src/storage/storage_prefix.ts` exporting `storage_prefix = "otis_dio_"`, with the comment from the Design and without any storage identifier.
   - `src/storage/user_store.ts`: import `storage_prefix`; `users_storage_key`, `current_user_id_storage_key`, and `onboarding_user_id_storage_key` become `` `${storage_prefix}users` ``, `` `${storage_prefix}current_user_id` ``, and `` `${storage_prefix}onboarding_user_id` ``. Nothing else in the file changes.
   - `src/storage/usage_records_store.ts`: import `storage_prefix`; `usage_records_storage_key` becomes `` `${storage_prefix}usage_records` ``.
   - `src/storage/session_state_store.ts`: import `storage_prefix`; `session_state_key_prefix` becomes `` `${storage_prefix}session_state.` ``.
   - `src/storage/unsent_prompt_store.ts`: import `storage_prefix`; `unsent_prompts_key_prefix` becomes `` `${storage_prefix}unsent_prompts.` ``.
   - `src/storage/technical_config_storage.ts`: import `storage_prefix`; the seven keys become `` `${storage_prefix}anthropic_api_key` ``, `` `${storage_prefix}API_key_removal_flag` ``, `` `${storage_prefix}cache_enabled` ``, `` `${storage_prefix}cache_TTL` ``, `` `${storage_prefix}otis_model` ``, `` `${storage_prefix}otis_reasoning_effort` ``, and `` `${storage_prefix}model_selection_revealed` ``.
2. Prefix the logging flag and the dev gallery's keys.
   - `src/diagnostics/otis_log.ts`: import `storage_prefix` from `../storage/storage_prefix`; `logging_enabled_storage_key` becomes exported and `` `${storage_prefix}logging_enabled` ``; add the comment from the Design above it. `read_stored_logging_flag` and `write_stored_logging_flag` stay as they are.
   - Add `src/dev/gallery_settings_storage_prefix.ts`: it imports `storage_prefix` from `../storage/storage_prefix` and exports `gallery_settings_storage_prefix` with the value `` `${storage_prefix}thinking_visuals_gallery/settings/` ``, with the comment from the Design.
   - `src/dev/thinking_visuals_gallery.ts`: delete `settings_storage_prefix`; import `gallery_settings_storage_prefix`; `settings_storage_key` uses it; move the existing comment above `settings_storage_key`.
3. Select the Backup's keys by the storage prefix.
   - `src/backup/persisted_state_transfer.ts`: import `storage_prefix`, `logging_enabled_storage_key`, and `gallery_settings_storage_prefix`; delete `backed_up_local_storage_prefix`; add `logging_enabled_storage_key` to `local_storage_keys_left_alone`; add `local_storage_key_prefixes_left_alone` holding `gallery_settings_storage_prefix`; rewrite `is_backed_up_local_storage_key` as specified in the Design; rewrite the module docblock and the comment above `local_storage_keys_left_alone`, and add the comment above `local_storage_key_prefixes_left_alone`. `read_backed_up_local_storage`, `replace_backed_up_local_storage`, and `backed_up_local_storage_keys` keep their bodies.
   - `src/backup/archive_validation.ts` is not edited.
4. Rename both databases and the opener.
   - `src/storage/indexed_db.ts`: import `storage_prefix`; rename `database_name` to `personal_data_database_name` with the value `` `${storage_prefix}personal_data` ``, in `open_thinking_machines_database` and in `read_stored_database_version`; rename `open_thinking_machines_database` to `open_personal_data_database`. `database_version`, `create_object_stores`, the store and index names, `run_write_transaction`, and `await_request` stay as they are.
   - `src/storage/seam/database_seam.ts`: the import and the call in `open_storage_database` use `open_personal_data_database`.
   - `src/backup/persisted_state_transfer.ts`: the import and the calls in `read_all_object_stores`, `read_live_object_store_names`, and `replace_all_object_stores` use `open_personal_data_database`.
   - `src/dev/notebook_dump_console_helper.ts`: the import and the calls in `read_all_notebooks` and `read_all_person_information` use `open_personal_data_database`.
   - `src/dev/meeting_dump_console_helper.ts`: the import and the call in `read_all_meetings` use `open_personal_data_database`.
   - `src/diagnostics/browser_log_store.ts`: import `storage_prefix`; `log_database_name` becomes `` `${storage_prefix}log` ``; rewrite the comment above it as in the Design.
   - The rename breaks every file under `tests/` that imports `open_thinking_machines_database`; list those `tsc` errors.
5. Limit `tabula_rasa` to the storage prefix.
   - `src/dev/storage_reset_console_helper.ts`: rewrite `tabula_rasa` as specified in the Design, with the helper that awaits one database deletion as a module-local function, and add the comment above `tabula_rasa`. `install_storage_reset_console_helper` stays as it is.
6. Rename the package and the site URL, then check for the working title.
   - `package.json`: `name` becomes `"otis_dio"`.
   - Run `npm install --package-lock-only`. Keep the regenerated `package-lock.json` as the command writes it. Report every change in it other than the two `name` fields.
   - `src/site_metadata/site_metadata.ts`: `default_site_url` becomes `"https://peopleoftheprompt.org/Otis_Dio/"`.
   - Search `src/`, `package.json`, `package-lock.json`, `index.html`, `vite.config.ts`, `scripts/`, and `public/` case-insensitively for `thinking.?machines` and `thinkingmachines`. The search finds nothing. A hit is fixed in this step when it is a storage name, the opener, or the package name; any other hit is reported.

## Documentation

The main model writes these statements after the tests pass. Each entry names a file and the sections whose statements the step changes.

- `documentation/INDEX.md` — the opening paragraph above the section "experience/ — the user-facing journey".
- `documentation/Terminology.md` — "Otis 1".
- `documentation/prose/Philosophy.md` — "The thesis".
- `documentation/platform/technology.md` — "Build stack" (the paragraph on the `window.otis` helpers, which names `otis.tabula_rasa()`); "Diagnostics log".
- `documentation/platform/data_and_storage.md` — "localStorage and sessionStorage"; "IndexedDB"; "Schema versions and breaking changes" (the list of the three version numbers); "What a version change does"; "Which changes are breaking"; "The storage seam"; "What the backup holds".
- `Tasks/read_aloud.md` — "Milestone 2 — The OpenAI key".
- `Tasks/Notes/update_and_migration.md` — "Terms"; "Update delivery"; "Version numbers in Otis 1"; "Decisions". The step's rule for `thinking_machines_OTIS_backups` applies.
- `Tasks/Notes/persisted_shape_check.md` — "Session state field `turn_draft`"; "Coverage".
- `Tasks/Notes/Otis_2_journeymap.md` — "Otis 1 and Otis 2"; "Generations".

## Asserted behaviours

The tests run under Vitest with jsdom and `fake-indexeddb/auto`. Each item has one expected result. Every behaviour starts from empty localStorage, empty sessionStorage, and no IndexedDB database, unless the item states otherwise.

### Storage names

- `storage_prefix` (`src/storage/storage_prefix.ts`) equals `"otis_dio_"`.
- `users_storage_key` (`src/storage/user_store.ts`) equals `"otis_dio_users"`.
- `usage_records_storage_key` (`src/storage/usage_records_store.ts`) equals `"otis_dio_usage_records"`.
- `session_state_key_prefix` (`src/storage/session_state_store.ts`) equals `"otis_dio_session_state."`.
- `unsent_prompts_key_prefix` (`src/storage/unsent_prompt_store.ts`) equals `"otis_dio_unsent_prompts."`.
- `anthropic_api_key_storage_key` (`src/storage/technical_config_storage.ts`) equals `"otis_dio_anthropic_api_key"`.
- `API_key_removal_flag_storage_key` (`src/storage/technical_config_storage.ts`) equals `"otis_dio_API_key_removal_flag"`.
- `logging_enabled_storage_key` (`src/diagnostics/otis_log.ts`) equals `"otis_dio_logging_enabled"`.
- `gallery_settings_storage_prefix` (`src/dev/gallery_settings_storage_prefix.ts`) equals `"otis_dio_thinking_visuals_gallery/settings/"`.
- After `set_current_user("user_a")`, `localStorage.getItem("otis_dio_current_user_id")` returns `"user_a"`.
- After `begin_or_resume_onboarding_user()` returns a user, `sessionStorage.getItem("otis_dio_onboarding_user_id")` returns that user's `user_id`.
- After `write_cache_enabled(false)`, `localStorage.getItem("otis_dio_cache_enabled")` returns `"false"`.
- After `write_cache_TTL("5m")`, `localStorage.getItem("otis_dio_cache_TTL")` returns `"5m"`.
- After `write_selected_otis_model(model)` with any `model` from `selectable_otis_model_ids`, `localStorage.getItem("otis_dio_otis_model")` returns `model`.
- After `write_selected_reasoning_effort(effort)` with any `effort` from `selectable_reasoning_efforts`, `localStorage.getItem("otis_dio_otis_reasoning_effort")` returns `effort`.
- After `write_model_selection_revealed(true)`, `localStorage.getItem("otis_dio_model_selection_revealed")` returns `"true"`.
- After `set_logging_enabled(false)`, `localStorage.getItem("otis_dio_logging_enabled")` returns `"false"`.
- `open_personal_data_database()` resolves to a database whose `name` is `"otis_dio_personal_data"` and whose `version` is `1`.
- After `append_log_entry_to_browser_store("key_a", "text_a")` and an awaited `read_browser_log_as_markdown()`, the names listed by `indexedDB.databases()` include `"otis_dio_log"`.
- A record written through a store on the storage seam, for example a conversation, is among the records `read_all_object_stores()` returns for its store.
- No file under `src/` contains `thinking_machines`, `thinking machines`, `thinking-machines`, or `thinkingmachines` in any letter case.
- The seam boundary check fails on the text `open_personal_data_database` in a file under `src/` outside `src/storage/seam/` and outside its allowlist, and passes on the files under `src/` after this step.

### The Backup

The live localStorage for the next three items holds `otis_dio_users` = `"[]"`, `otis_dio_cache_TTL` = `"1h"`, `otis_dio_anthropic_api_key` = `"sk-ant-live"`, `otis_dio_API_key_removal_flag` = `"true"`, `otis_dio_logging_enabled` = `"false"`, `otis_dio_thinking_visuals_gallery/settings/clouds_in_the_sky/style_a` = `"{}"`, `thinking_machines.users` = `"[]"`, and `unrelated_key` = `"x"`.

- `read_backed_up_local_storage()` returns exactly `{ "otis_dio_users": "[]", "otis_dio_cache_TTL": "1h" }`.
- After `replace_backed_up_local_storage({ "otis_dio_cache_TTL": "5m" })`, `otis_dio_cache_TTL` is `"5m"`, `otis_dio_users` is absent, and every other live key keeps its value.
- After `replace_backed_up_local_storage` with an archive holding `otis_dio_anthropic_api_key` = `"sk-ant-archived"`, `otis_dio_API_key_removal_flag` = `"false"`, `otis_dio_logging_enabled` = `"true"`, `otis_dio_thinking_visuals_gallery/settings/fractal_clouds/style_b` = `"{}"`, and `thinking_machines.cache_TTL` = `"5m"`, the four live keys `otis_dio_anthropic_api_key`, `otis_dio_API_key_removal_flag`, `otis_dio_logging_enabled`, and `otis_dio_thinking_visuals_gallery/settings/clouds_in_the_sky/style_a` keep their live values, and neither `otis_dio_thinking_visuals_gallery/settings/fractal_clouds/style_b` nor `thinking_machines.cache_TTL` exists.
- `assert_archived_state_valid` throws `Archive_validation_error` whose `location` starts with `the archived entry "otis_dio_users"` for an archive whose `local_storage` holds `otis_dio_users` = `"{}"`.
- `assert_archived_state_valid` throws `Archive_validation_error` whose `location` starts with `the archived entry "otis_dio_usage_records"` for an archive whose `local_storage` holds `otis_dio_usage_records` = `"{}"`.
- `assert_archived_state_valid` throws `Archive_validation_error` whose `location` starts with `the archived entry "otis_dio_session_state.user_a"` for an archive whose `local_storage` holds `otis_dio_session_state.user_a` = `"[]"`.
- `assert_archived_state_valid` throws `Archive_validation_error` whose `location` starts with `the archived entry "otis_dio_unsent_prompts.user_a"` for an archive whose `local_storage` holds `otis_dio_unsent_prompts.user_a` = `"{\"conversation_a\":1}"`.
- `assert_archived_state_valid` does not throw for an archive with empty object stores whose `local_storage` holds `thinking_machines.users` = `"{}"`.

### `tabula_rasa`

`tabula_rasa` is reached as `window.otis.tabula_rasa` after `install_otis_console()` and `install_storage_reset_console_helper()`. `confirm` and `console` are stubbed. The storage for the items after the first two holds the localStorage keys `otis_dio_users`, `otis_dio_anthropic_api_key`, `otis_dio_logging_enabled`, `otis_dio_thinking_visuals_gallery/settings/clouds_in_the_sky/style_a`, `thinking_machines.users`, and `unrelated_key`; the sessionStorage key `otis_dio_onboarding_user_id`; and the databases `otis_dio_personal_data`, `otis_dio_log`, `thinking_machines`, and `unrelated_database`, all closed.

- `tabula_rasa` calls `confirm` once, with exactly "Delete every localStorage entry and every IndexedDB database whose name starts with otis_dio_? This cannot be undone."
- When `confirm` returns `false`, every localStorage key and every database is unchanged, and `console.log` is called with `"Cancelled"`.
- When `confirm` returns `true`, after the awaited call no localStorage key starting with `otis_dio_` exists.
- When `confirm` returns `true`, after the awaited call `thinking_machines.users` and `unrelated_key` keep their values.
- When `confirm` returns `true`, after the awaited call `sessionStorage.getItem("otis_dio_onboarding_user_id")` keeps its value.
- When `confirm` returns `true`, after the awaited call the names listed by `indexedDB.databases()` are exactly `thinking_machines` and `unrelated_database`.
- When `confirm` returns `true`, `console.log` is called with `"✓ 4 localStorage entries removed"`, then `"✓ 2 IndexedDB databases deleted"`, then `"tabula_rasa complete"`.

### The package and the site URL

- `resolve_site_url(undefined)` returns `"https://peopleoftheprompt.org/Otis_Dio/"`.
- The `name` in `package.json` is `"otis_dio"`.
- The top-level `name` and the `name` of `packages[""]` in `package-lock.json` are `"otis_dio"`.

## Out of scope

- "One entry per stored value" restructures the fields of `Stored_user`, the session state, and the unsent prompts into entries of their own. In this step the user roster key, the session state keys, and the unsent prompts keys receive only the prefix; their functions, types, and validators stay as they are.
- "The database without users" deletes `user_id` from every record, key, and index. In this step the database changes only its name and the name of its opener; `create_object_stores`, the stores, the indexes, and the records stay as they are.
- "Onboarding without users" deletes `onboarding_user_id` and the `session_storage` area of the storage seam. In this step the sessionStorage key receives only the prefix.
- "Test reconciliation" changes the files under `tests/`. This step changes none.
- The version numbers `database_version`, `log_database_version`, and `backup_format_version` are unchanged.
- Restoring an archive written before this step, or an Otis 1 Backup: its `thinking_machines.` localStorage entries are not written by a restore, and nothing converts them.
