# Test reconciliation

The specification of this plan is the step "Test reconciliation" in `Milestones/one_install_one_person.milestone.md`, read together with that file's chapters Terminology, Facts, Decisions, and Out of scope. Its decisions are closed. The step restores a green suite and re-asserts the intended behaviour of every step of the milestone, against the code under `src/` as it is. The step is experimental: it runs the sequence the milestone sets out for it, and the run shows whether that shape holds.

## Design

### No file under `src/` changes

The step writes and deletes files under `tests/` only. The asserted behaviours below describe the code under `src/` as it is at the end of the four built steps. A test that fails against the code is a finding for the main model. The test-writer reports it with the item, the test, and the failure, and never changes a file under `src/` to make a test pass.

### The sequence

The step has no implementers. After the review and the judging of this plan, one Sonnet agent triages `tests/` against the section Asserted behaviours: it assigns every test file the step touches to exactly one area, with one action, keep, edit in place, delete and write from scratch, or delete. Edit in place is for the clear cases only. The main model judges the triage and deletes the files marked for deletion before the area writers start. Then five Sonnet test-writers, one per area, work one after another and never concurrently, each on the files of its own area only. Verification, Documentation, and Close follow as in the standard sequence.

A file the triage marks for deletion can assert behaviour that the section Asserted behaviours does not hold, because it lies outside the milestone, for example the order of `theme_option_lines`. For every such file, the triage names each behaviour the file asserts that the section does not hold and that the code under `src/` still has, as an item with one deterministic expected result. The area writer writes those items anew from the code, in the same way as the items of its units. A behaviour the milestone deleted is not named.

### The five areas

Each module under `src/` that an asserted behaviour names belongs to exactly one area. An item may use a module of another area as a means, for example to store a record; the unit the item stands in belongs to the area of the module under test. The lists also name modules that no asserted behaviour names, so that every test file the step touches has an area. The triage names any further module whose test file the step touches, and the main model assigns it when it judges the triage.

1. Storage names and the seam:
   - `src/storage/storage_prefix.ts`
   - `src/storage/seam/local_storage_seam.ts` and `src/storage/seam/database_seam.ts`
   - `src/storage/technical_config_storage.ts` and `src/storage/usage_records_store.ts`
   - `src/diagnostics/otis_log.ts` and `src/diagnostics/browser_log_store.ts`
   - `src/dev/gallery_settings_storage_prefix.ts` and `src/dev/storage_reset_console_helper.ts`
   - `src/site_metadata/site_metadata.ts`, `package.json`, and `package-lock.json`
   - the seam boundary check, which reads every file under `src/`
2. Stored values:
   - `src/storage/preference_store.ts` and `src/storage/watch_time_by_world_store.ts`
   - `src/storage/active_conversation_id_store.ts`, `src/storage/onboarding_resume_step_store.ts`, and `src/storage/folded_categories_store.ts`
   - `src/storage/unsent_prompt_store.ts`
   - `src/diagnostics/file_log.ts`, for `log_unrecognised_preference`
   - `src/theme/theme_application.ts`, `src/fonts/font_application.ts`, `src/localisation/document_language.ts`, and `src/localisation/current_UI_strings.ts`
   - `src/ui/column_width.ts` and `src/pages/prompt_box.ts`
   - `src/visual_representation/visual_representation_scene_image.ts`
   - `src/diagnostics/log_export_overlay.ts`
   - `src/theme/theme_catalog.ts`, `src/localisation/locale.ts`, and `src/fonts/font_catalog.ts`
   - `src/thinking_visuals/visuals/blank_screen.ts`
   - `src/anthropic/confirmed_invalid_API_key.ts`
3. Backup and restore:
   - `src/backup/persisted_state_transfer.ts`
   - `src/backup/archive_validation.ts`
   - `src/backup/backup_archive.ts`
   - `src/backup/personal_data_check.ts`
   - `src/backup/restore_backup.ts`, `src/backup/restore_backup_control.ts`, and `src/backup/create_backup.ts`
4. The database without users:
   - `src/storage/indexed_db.ts`
   - `src/storage/conversation_store.ts`, `src/storage/conversation_category_store.ts`, `src/storage/notebook_store.ts`, `src/storage/person_information_store.ts`, `src/storage/meeting_store.ts`, and `src/storage/custom_style_store.ts`
   - `src/storage/meeting_turn_commit.ts`, `src/storage/conversation_turn_commit.ts`, and `src/storage/unwrapped_meeting_discard.ts`
   - `src/storage/tool_result_store.ts`
   - `src/otis/turn_write_set.ts`, `src/otis/otis_tool_storage.ts`, `src/otis/tool_composition.ts`, `src/otis/notebook_tools.ts`, and `src/otis/person_information_tool.ts`
   - `src/conversation_history/conversation_history_read_tools.ts`, `src/conversation_history/conversation_history_write_tools.ts`, `src/conversation_history/conversation_history_snapshot.ts`, and `src/conversation_history/sort_conversation_flow.ts`
   - `src/pages/conversation_title_and_category.ts` and `src/pages/conversation_session.ts`
   - `src/otis/recall_context.ts`, `src/otis/dynamic_intents.ts`, and `src/otis/conversation_turn.ts`
   - `src/thinking_visuals/thinking_visual_content.ts`, `src/thinking_visuals/custom_styles.ts`, and `src/thinking_visuals/custom_style_controller.ts`
   - `src/dev/conversation_history_console_helper.ts`, `src/dev/notebook_dump_console_helper.ts`, and `src/dev/meeting_dump_console_helper.ts`
5. Onboarding, routes, and pages:
   - `src/storage/onboarding_completion_flag_store.ts` and `src/initial_route.ts`
   - `src/pages/onboarding/onboarding.ts`, `src/pages/onboarding/language_step.ts`, `src/pages/onboarding/appearance_step.ts`, and `src/pages/onboarding/meet_otis_step.ts`
   - `src/ui/fixed_actions.ts`
   - `src/pages/technical_config_page.ts`, `src/pages/home_page.ts`, `src/pages/conversation_start_page.ts`, `src/pages/appearance_page.ts`, `src/pages/config_hub_page.ts`, and `src/pages/conversation_page.ts`
   - `src/main.ts`
   - `src/localisation/UI_strings_english.ts`, `src/localisation/UI_strings_deutsch.ts`, and `src/localisation/UI_strings_espanol.ts`
   - `src/otis/otis_manual_tool.ts`, `src/otis/tool_entry_registry.ts`, and `src/otis/ruse_generator_tool.ts`

### Rules for every area writer

- A test file lives in `tests/` at the path that mirrors its module under `src/`, and imports through the `@src` alias (`documentation/platform/technology.md`, Testing). A test file that needs a database imports `fake-indexeddb/auto` at its top.
- A test in doubt is deleted and written from scratch (`prompts/Workflows_and_reviews.md`, Test-writer — Sonnet).
- An asserted behaviour whose property holds for any data is kept, with neutral data. An asserted behaviour that exists only for a stored shape nothing writes any more is deleted.
- No test writes `otis_dio_users`, `otis_dio_current_user_id`, a `user_id` field, or a key or database name that carries the working title into storage as test data, because no code reads them.
- No test calls `window.sessionStorage.clear()` or otherwise touches sessionStorage, because no code uses sessionStorage.
- No test contains the working title, in any spelling or letter case, in test data, a test name, or a comment.
- No test checks that a text, an identifier, or a file is absent from `src/`.

### Verification

At Verification, the main model searches `tests/` once for the working title in every spelling of the Terminology of the milestone, and for the identifiers of the removed user, among them `otis_dio_users`, `current_user`, `onboarding_user`, `Stored_user`, `session_state`, and `user_id`. The message role `user` of the Anthropic API, `user_prompt`, and `user_message` are outside that search. No test asserts it.

### The comment rule of the seam boundary check

The word `localStorage` stands in a comment of `src/anthropic/record_model_usage.ts`, `src/storage/active_conversation_id_store.ts`, `src/storage/onboarding_completion_flag_store.ts`, `src/storage/onboarding_resume_step_store.ts`, and `src/storage/unsent_prompt_store.ts`, all outside the seam and outside its allowlist. The existing check (`tests/storage/seam_boundary.test.ts`) skips every line whose trimmed text starts with `//`, `*`, or `/*`, so a comment never counts. The writer of area 1 keeps that rule and the matching rule of every other pattern, and replaces only the pattern of the opener with `open_personal_data_database`.

### What does not change

- Every file under `src/`.
- `package.json`, `package-lock.json`, `vite.config.ts`, and `tsconfig.json`.
- Every file under `documentation/` until the documentation phase, which the main model runs after the tests pass.
- `Milestones/one_install_one_person.milestone.md` and `Status.md`, which the main model updates at the close.
- The version numbers `database_version`, `log_database_version`, and `backup_format_version`.

## Implementation steps

Each step is one area writer. The writer works on the test files the triage assigned to its area, with the action the triage gave each file, and writes tests for every item of its units that no assigned file covers and for every item the triage named for a deleted file of its area. It follows Rules for every area writer. It changes no file under `src/` or `documentation/`, and no test file of another area.

The gate of each step, run one after the other and never concurrently: first the targeted vitest run of the test files the step created or changed (`npx vitest run <the files>`), then `tsc`. The targeted run passes, apart from failures the writer reports as findings. `tsc` reports no error in a file the step created or changed. Errors `tsc` reports in the files of a later area are listed in the step's report and not fixed. After step 5, `tsc` reports no error.

1. Storage names and the seam. Units: Storage names; Technical configuration reads; The storage seam: string entries; The storage seam: whole-store operations; The seam boundary check; `tabula_rasa`; The package and the site URL.
2. Stored values. Units: Preferences; Expert worlds; Watch time; The active conversation's id, the onboarding resume step, and the folded categories; Unsent prompts; Applying the preferences; The prompt box; The log export overlay.
3. Backup and restore. Units: The Backup; The restore validation; The archive; The personal data check.
4. The database without users. Units: The schema; The conversation store; The conversation category store; The notebook store; The person information store; The meeting store and the meeting turn commit; The unwrapped-meeting discard; The turn write set and the turn commits; The tool storage and the tool bundles; The conversation-history tools; The sort flow; The title and category line; The conversation session; The earned history intent; The listener taste; The recall context; The conversation turn; The custom styles; The dev console helpers.
5. Onboarding, routes, and pages. Units: The onboarding completion flag; The initial route; The onboarding steps; Meet Otis; The meeting turn; The fixed actions; The Technical configuration page; Boot; Home; Conversation start; The Appearance page; The Configuration page; Interface texts; The renames.

## Documentation

The main model writes these statements after the tests pass.

- `documentation/platform/data_and_storage.md`
  - The storage seam
- `documentation/platform/technology.md`
  - Testing

## Asserted behaviours

The list covers the whole milestone, in the final state of the code. Each item has one expected result.

Shorthands, used by the items below:

- Every behaviour runs under Vitest with jsdom, on a fresh `fake-indexeddb` factory without any database, and an empty localStorage, with the English catalog selected because `otis_dio_language` is absent, unless the item names stored records, entries, or another state.
- "Logs": `log_unrecognised_preference` (`src/diagnostics/file_log.ts`) is called, observed through a mock of that module. "Nothing logs": it is not called.
- "The API key stored": localStorage holds `otis_dio_anthropic_api_key` as `"sk-ant-test"`.
- "The flag set": localStorage holds `otis_dio_onboarding_completion_flag` as `"true"`.
- "The technical configuration keys stored": localStorage holds `otis_dio_anthropic_api_key` as `"sk-ant-test"`, `otis_dio_API_key_removal_flag` as `"true"`, `otis_dio_cache_enabled` as `"true"`, `otis_dio_cache_TTL` as `"5m"`, `otis_dio_otis_model` as `"x"`, `otis_dio_otis_reasoning_effort` as `"x"`, and `otis_dio_model_selection_revealed` as `"true"`.
- "The check answers `<value>`": `is_any_personal_data_stored` (`src/backup/personal_data_check.ts`) is mocked to resolve to `<value>`. "The check held open": it is mocked to return a promise the test resolves later. "The check fails": it is mocked to reject with `new Error("x")`.
- "The raw record": the value that the object store's own `get` answers when the store is read outside the seam, through `open_personal_data_database` and `await_request`.
- "Conversation `<id>`": the record `{ conversation_id: "<id>", intent_id: "learn_about", created_at: "2026-01-01T00:00:00.000Z", conversation_opening: { role: "user", content: "opening" }, turns: [] }`, with another `created_at`, `title`, or `category_id` where the item names one, stored with `put_record` and `validate_stored_conversation`.
- "Category `<id>` named `<name>`": the record `{ category_id: "<id>", name: "<name>", created_at: "2026-01-01T00:00:00.000Z" }`, with another `created_at` where the item names one, stored with `put_record` and `validate_stored_conversation_category`.
- "A complete meeting turn": `{ turn_id: "t1", user_message: "hi", wraps: false, created_at: "2026-01-01T00:00:00.000Z", messages: [], message_id: null }`.
- "An unwrapped meeting": `{ meeting_kind: "meet_otis", wrapped: false, created_at: "2026-01-01T00:00:00.000Z", turns: [<a complete meeting turn>] }`, stored with `put_record` and `validate_stored_meeting`. "A wrapped meeting": the same record with `wrapped: true`.
- "A stored turn": `{ turn_id: "t9", intent_id: "learn_about", user_prompt: "hi", turn_status: "ready_to_reveal", created_at: "2026-01-01T00:00:00.000Z", messages: [], message_id: null }`.
- "The notebook pages `<pages>` stored": one `write_notebook_page(<title>, <content>)` per page. "The notebook page `A` stored": the notebook pages `{ A: "1" }` stored.
- "The person information `<text>` stored": `write_person_information(<text>)`.
- "The mocked `run_otis_turn`": a mock of `src/otis/run_otis_turn.ts` whose `run_otis_turn` answers `{ status: "reply_ready", reply_text: "r", entries: [], messages: [{ role: "assistant", content: [{ type: "text", text: "r" }] }], message_id: "m1" }`.
- "A tool use of `<name>` with `<input>`": `{ type: "tool_use", id: "u1", name: "<name>", input: <input> }`, passed to a bundle's `dispatch`.
- "The turn setup": the mocked `run_otis_turn`; `apply_artificial_thinking_delay` (`src/dev/artificial_thinking_delay.ts`) mocked to resolve at once, because it waits 5 s in a DEV build; conversation `"c1"` stored; the turn started with `start_conversation_turn({ api_key: "k", conversation_id: "c1", intent: available_intents[0], user_prompt: "hi" })`; and the item awaits `registered_conversation_turn("c1").result`.
- "The seam boundary check": the check `documentation/platform/data_and_storage.md`, The storage seam, describes. Its allowlist is `src/backup/`, `src/diagnostics/`, `src/dev/`, and the schema module `src/storage/indexed_db.ts`; `src/storage/seam/` is the seam. "Its rule, applied to a path and a text": the check's decision for one file, given its path under `src/` and its text, which the test exercises without writing a file.
- The rules named in Not carried over:
  - "Rule stored shape": an asserted behaviour that exists only for a stored shape nothing writes any more is deleted.
  - "Rule test data": no test writes `otis_dio_users`, `otis_dio_current_user_id`, a `user_id` field, or a key or database name that carries the working title into storage as test data.
  - "Rule absence check": the absence checks of "The storage prefix" and "Onboarding without users" are deleted; the main model's search at Verification replaces the check of `tests/`.
  - "Rule sessionStorage": no code uses sessionStorage, so no test touches it.

### Storage names

- `storage_prefix` (`src/storage/storage_prefix.ts`) equals `"otis_dio_"`.
- `usage_records_storage_key` (`src/storage/usage_records_store.ts`) equals `"otis_dio_usage_records"`.
- `anthropic_api_key_storage_key` (`src/storage/technical_config_storage.ts`) equals `"otis_dio_anthropic_api_key"`.
- `API_key_removal_flag_storage_key` (`src/storage/technical_config_storage.ts`) equals `"otis_dio_API_key_removal_flag"`.
- `logging_enabled_storage_key` (`src/diagnostics/otis_log.ts`) equals `"otis_dio_logging_enabled"`.
- `gallery_settings_storage_prefix` (`src/dev/gallery_settings_storage_prefix.ts`) equals `"otis_dio_thinking_visuals_gallery/settings/"`.
- After `write_cache_enabled(false)`, `localStorage.getItem("otis_dio_cache_enabled")` answers `"false"`.
- After `write_cache_TTL("5m")`, `localStorage.getItem("otis_dio_cache_TTL")` answers `"5m"`.
- After `write_selected_otis_model(model)` with any `model` from `selectable_otis_model_ids`, `localStorage.getItem("otis_dio_otis_model")` answers `model`.
- After `write_selected_reasoning_effort(effort)` with any `effort` from `selectable_reasoning_efforts`, `localStorage.getItem("otis_dio_otis_reasoning_effort")` answers `effort`.
- After `write_model_selection_revealed(true)`, `localStorage.getItem("otis_dio_model_selection_revealed")` answers `"true"`.
- After `set_logging_enabled(false)`, `localStorage.getItem("otis_dio_logging_enabled")` answers `"false"`.
- After `append_log_entry_to_browser_store("key_a", "text_a")` and an awaited `read_browser_log_as_markdown()`, the names listed by `indexedDB.databases()` include `"otis_dio_log"`.
- `technical_config_storage_keys` holds exactly `otis_dio_anthropic_api_key`, `otis_dio_API_key_removal_flag`, `otis_dio_cache_enabled`, `otis_dio_cache_TTL`, `otis_dio_otis_model`, `otis_dio_otis_reasoning_effort`, and `otis_dio_model_selection_revealed`.

### Technical configuration reads

- With `otis_dio_cache_enabled` absent, `read_cache_enabled()` answers `true`.
- With `otis_dio_cache_enabled` holding `"false"`, `read_cache_enabled()` answers `false`.
- With `otis_dio_cache_enabled` holding `"no"`, `read_cache_enabled()` answers `true`, and `otis_dio_cache_enabled` still holds `"no"`.
- With `otis_dio_cache_TTL` absent, `read_cache_TTL()` answers `"1h"`.
- With `otis_dio_cache_TTL` holding `"5m"`, `read_cache_TTL()` answers `"5m"`.
- With `otis_dio_cache_TTL` holding `"10m"`, `read_cache_TTL()` answers `"1h"`, and `otis_dio_cache_TTL` still holds `"10m"`.
- With `otis_dio_otis_model` absent, `read_selected_otis_model()` answers `otis_model` (`src/anthropic/anthropic_models.ts`).
- With `otis_dio_otis_model` holding `"x"`, `read_selected_otis_model()` answers `otis_model`, and `otis_dio_otis_model` still holds `"x"`.
- With `otis_dio_otis_reasoning_effort` absent, `read_selected_reasoning_effort()` answers `otis_reasoning_effort` (`src/anthropic/anthropic_models.ts`).
- With `otis_dio_otis_reasoning_effort` holding `"x"`, `read_selected_reasoning_effort()` answers `otis_reasoning_effort` (`src/anthropic/anthropic_models.ts`), and `otis_dio_otis_reasoning_effort` still holds `"x"`.
- With `otis_dio_model_selection_revealed` absent, `read_model_selection_revealed()` answers `false`.
- With `otis_dio_model_selection_revealed` holding `"yes"`, `read_model_selection_revealed()` answers `false`.
- With `otis_dio_API_key_removal_flag` absent, `read_API_key_removal_flag()` answers `false`.
- After `set_API_key_removal_flag()`, `read_API_key_removal_flag()` answers `true`.
- After `set_API_key_removal_flag()` and `write_stored_api_key("sk-ant-test")`, `otis_dio_API_key_removal_flag` is absent and `read_stored_api_key()` answers `"sk-ant-test"`.
- With `otis_dio_cache_enabled` holding `"no"`, `otis_dio_cache_TTL` holding `"10m"`, `otis_dio_otis_model` holding `"x"`, `otis_dio_otis_reasoning_effort` holding `"x"`, and `otis_dio_model_selection_revealed` holding `"yes"`, one call of each of the five reads makes nothing log.

### The storage seam: string entries

- After `write_string_entry({ key: "otis_dio_x", value: "v" })`, `localStorage.getItem("otis_dio_x")` answers `"v"`.
- With localStorage holding `otis_dio_x` as `"v"`, `read_string_entry({ key: "otis_dio_x" })` answers `"v"`.
- With `otis_dio_x` absent, `read_string_entry({ key: "otis_dio_x" })` answers `null`.
- After `remove_entry({ key: "otis_dio_x" })` on localStorage holding `otis_dio_x`, `localStorage.getItem("otis_dio_x")` answers `null`.
- A key without the prefix, such as `"unprefixed_key"`, passed as the `key` of `read_JSON_entry`, `write_JSON_entry`, `mutate_JSON_entry`, `read_string_entry`, `write_string_entry`, or `remove_entry` is a type error: a `// @ts-expect-error` on each such call holds under `tsc`.

### The storage seam: whole-store operations

- `read_all_records({ store_name: "conversation_categories", validate: validate_stored_conversation_category })` on an empty store answers `[]`.
- With category `"b"` named `"B"` and category `"a"` named `"A"` stored, `read_all_records` over `conversation_categories` answers the records of `"a"`, then `"b"`.
- With the category record `{ category_id: "a", name: "", created_at: "2026-01-01T00:00:00.000Z" }` written outside the seam with the object store's own `put`, `read_all_records` over `conversation_categories` rejects with a `Storage_failure` whose `location` is `a record in store "conversation_categories", field "name"`.
- In the same case, the handler registered with `register_storage_failure_handler` is called once.
- `count_records({ store_name: "conversations" })` on an empty store answers `0`.
- With conversations `"a"`, `"b"`, and `"c"` stored, `count_records({ store_name: "conversations" })` answers `3`.
- Inside one `run_storage_transaction` over `conversation_categories`, a `get_all_records` issued after the `put_record` of category `"a"` receives a list that holds category `"a"`.

### The seam boundary check

- Its rule, applied to the path `src/pages/example.ts` and the text `open_personal_data_database();`, reports a violation.
- Its rule, applied to the path `src/backup/example.ts` and the text `open_personal_data_database();`, reports no violation.
- Its rule, applied to the path `src/storage/indexed_db.ts` and the text `open_personal_data_database();`, reports no violation.
- Its rule, applied to the path `src/storage/seam/example.ts` and the text `open_personal_data_database();`, reports no violation.
- Applied to every file under `src/`, the check reports no violation.

### `tabula_rasa`

`tabula_rasa` is reached as `window.otis.tabula_rasa` after `install_otis_console()` and `install_storage_reset_console_helper()`. `confirm` and `console` are stubbed. The storage for the items after the first two holds the localStorage keys `otis_dio_usage_records`, `otis_dio_anthropic_api_key`, `otis_dio_logging_enabled`, `otis_dio_thinking_visuals_gallery/settings/clouds_in_the_sky/style_a`, and `unrelated_key`, and the databases `otis_dio_personal_data`, `otis_dio_log`, and `unrelated_database`, all closed.

- `tabula_rasa` calls `confirm` once, with exactly "Delete every localStorage entry and every IndexedDB database whose name starts with otis_dio_? This cannot be undone."
- When `confirm` returns `false`, every localStorage key and every database is unchanged, and `console.log` is called with `"Cancelled"`.
- When `confirm` returns `true`, after the awaited call no localStorage key starting with `otis_dio_` exists.
- When `confirm` returns `true`, after the awaited call `unrelated_key` keeps its value.
- When `confirm` returns `true`, after the awaited call the names listed by `indexedDB.databases()` are exactly `unrelated_database`.
- When `confirm` returns `true`, `console.log` is called with `"✓ 4 localStorage entries removed"`, then `"✓ 2 IndexedDB databases deleted"`, then `"tabula_rasa complete"`.

### The package and the site URL

- `resolve_site_url(undefined)` answers `"https://peopleoftheprompt.org/Otis_Dio/"`.
- The `name` in `package.json` is `"otis_dio"`.
- The top-level `name` and the `name` of `packages[""]` in `package-lock.json` are `"otis_dio"`.

### Preferences

- With `otis_dio_theme` absent, `read_theme()` answers `"light"`, `otis_dio_theme` stays absent, and nothing logs.
- After `write_theme("dark")`, `otis_dio_theme` holds the string `"dark"` and `read_theme()` answers `"dark"`.
- With `otis_dio_theme` holding `"pastel"`, `read_theme()` answers `"light"`, `otis_dio_theme` still holds `"pastel"`, and `log_unrecognised_preference` is called once with `{ key: "otis_dio_theme", stored_value: "pastel", default_value: "light" }`.
- With `otis_dio_theme` holding `"pastel"`, two calls of `read_theme()` in one module instance call `log_unrecognised_preference` once.
- With `otis_dio_theme` holding `"pastel"`, a call of `read_theme()` after `vi.resetModules()` and a fresh import of `src/storage/preference_store.ts` calls `log_unrecognised_preference` again.
- With `otis_dio_theme` holding `"pastel"` and `otis_dio_font_size` holding `"huge"`, `read_theme()` and `read_font_size()` each call `log_unrecognised_preference` once, with their own key.
- With `otis_dio_language` absent, `read_language()` answers `"english"`.
- With `otis_dio_language` holding `"deutsch"`, `read_language()` answers `"deutsch"`.
- With `otis_dio_language` holding `" Deutsch "`, `read_language()` answers `"deutsch"` and nothing logs.
- With `otis_dio_language` holding `"klingon"`, `read_language()` answers `"english"` and logs with `default_value` `"english"`.
- With `otis_dio_visual_representation` absent, `read_visual_representation()` answers `"none"`.
- With `otis_dio_visual_representation` holding `"none"`, `read_visual_representation()` answers `"none"` and nothing logs.
- With `otis_dio_visual_representation` holding `"hypa"`, `read_visual_representation()` answers `"hypa"`.
- With `otis_dio_visual_representation` holding `"Soki"`, `read_visual_representation()` answers `"soki"` and nothing logs.
- With `otis_dio_visual_representation` holding `"bogus"`, `read_visual_representation()` answers `"none"` and logs.
- With `otis_dio_reading_font` absent, `read_reading_font()` answers `"sans_default"`.
- With `otis_dio_reading_font` holding `"dejavu_serif"`, `read_reading_font()` answers `"dejavu_serif"`.
- With `otis_dio_reading_font` holding `"comic"`, `read_reading_font()` answers `"sans_default"` and logs.
- With `otis_dio_code_font` absent, `read_code_font()` answers `"mono_default"`.
- With `otis_dio_code_font` holding `"fira_code"`, `read_code_font()` answers `"fira_code"`.
- With `otis_dio_font_size` absent, `read_font_size()` answers `"medium"`.
- With `otis_dio_font_size` holding `"jumbo"`, `read_font_size()` answers `"jumbo"`.
- With `otis_dio_blank_screen_color` absent, `read_blank_screen_color()` answers `"#000000"`.
- With `otis_dio_blank_screen_color` holding `"#1a2b3c"`, `read_blank_screen_color()` answers `"#1a2b3c"`.
- With `otis_dio_blank_screen_color` holding `"#1A2B3C"`, `read_blank_screen_color()` answers `"#000000"` and logs.
- With `otis_dio_blank_screen_color` holding `"red"`, `read_blank_screen_color()` answers `"#000000"` and logs.
- After `write_blank_screen_color("#336699")`, `otis_dio_blank_screen_color` holds the string `"#336699"`.
- With `otis_dio_wide_column` absent, `read_wide_column()` answers `false`.
- After `write_wide_column(true)`, `otis_dio_wide_column` holds the string `"true"` and `read_wide_column()` answers `true`.
- After `write_wide_column(false)`, `otis_dio_wide_column` holds the string `"false"` and `read_wide_column()` answers `false`.
- With `otis_dio_wide_column` holding `"yes"`, `read_wide_column()` answers `false` and logs with `default_value` `"false"`.
- With `otis_dio_prompt_box_maximized` absent, `read_prompt_box_maximized()` answers `false`.
- After `write_prompt_box_maximized(true)`, `otis_dio_prompt_box_maximized` holds the string `"true"` and `read_prompt_box_maximized()` answers `true`.

### Expert worlds

- With `otis_dio_expert_world_ids` absent, `read_expert_world_ids()` answers `[]`.
- After `write_expert_world_membership("fractal_clouds", true)` on an absent entry, `otis_dio_expert_world_ids` holds the JSON text `["fractal_clouds"]`.
- After `write_expert_world_membership("fractal_clouds", true)` twice, `read_expert_world_ids()` answers `["fractal_clouds"]`.
- After `write_expert_world_membership("a", true)`, `write_expert_world_membership("b", true)`, and `write_expert_world_membership("a", false)`, `read_expert_world_ids()` answers `["b"]`.
- After `write_expert_world_membership("a", true)` and `write_expert_world_membership("a", false)`, `otis_dio_expert_world_ids` is absent.
- `write_expert_world_membership("a", false)` on an absent entry leaves `otis_dio_expert_world_ids` absent.
- With `otis_dio_expert_world_ids` holding `[""]`, `read_expert_world_ids()` throws `Storage_failure` with the location `the storage entry "otis_dio_expert_world_ids", field "[0]"`.
- With `otis_dio_expert_world_ids` holding `not json`, `write_expert_world_membership("a", true)` throws `Storage_failure` and the entry still holds `not json`.

### Watch time

- With `otis_dio_watch_time_by_world` absent, `read_watch_time_by_world()` answers `{}`.
- After `add_watch_time("clouds_in_the_sky", 500)`, `read_watch_time_by_world()` answers `{ clouds_in_the_sky: 500 }`.
- After `add_watch_time("clouds_in_the_sky", 500)` and `add_watch_time("clouds_in_the_sky", 250)`, `read_watch_time_by_world()` answers `{ clouds_in_the_sky: 750 }`.
- `add_watch_time("clouds_in_the_sky", 0)` on an absent entry leaves `otis_dio_watch_time_by_world` absent.
- `add_watch_time("clouds_in_the_sky", -10)` after `add_watch_time("clouds_in_the_sky", 500)` leaves the total at `500`.
- `accumulate_watch_time(totals, "x", 0)` returns the same reference `totals`.
- With `otis_dio_watch_time_by_world` holding `{"clouds_in_the_sky":"a"}`, `read_watch_time_by_world()` throws `Storage_failure` with the location `the storage entry "otis_dio_watch_time_by_world", field "clouds_in_the_sky"`.

### The active conversation's id, the onboarding resume step, and the folded categories

- With `otis_dio_active_conversation_id` absent, `read_active_conversation_id()` answers `null`.
- After `set_active_conversation_id("c1")`, `otis_dio_active_conversation_id` holds the string `"c1"` and `read_active_conversation_id()` answers `"c1"`.
- After `set_active_conversation_id("c1")` and `clear_active_conversation_id()`, `otis_dio_active_conversation_id` is absent.
- After `save_onboarding_resume_step("welcome")`, `otis_dio_onboarding_resume_step` holds the string `"welcome"` and `read_onboarding_resume_step()` answers `"welcome"`.
- After `save_onboarding_resume_step("welcome")` and `clear_onboarding_resume_step()`, `otis_dio_onboarding_resume_step` is absent and `read_onboarding_resume_step()` answers `null`.
- With `otis_dio_folded_categories` absent, `read_folded_categories()` answers `[]`.
- After `set_category_folded("a", true)`, `otis_dio_folded_categories` holds the JSON text `["a"]`.
- After `set_category_folded("a", true)` and `set_category_folded("b", true)`, `read_folded_categories()` answers `["a", "b"]`.
- After `set_category_folded("a", true)`, `set_category_folded("b", true)`, and `set_category_folded("a", false)`, `read_folded_categories()` answers `["b"]`.
- After `set_category_folded("a", true)` and `set_category_folded("a", false)`, `otis_dio_folded_categories` is absent.
- `set_category_folded("a", false)` on an absent entry leaves `otis_dio_folded_categories` absent.
- With `otis_dio_folded_categories` holding `[1]`, `read_folded_categories()` throws `Storage_failure` with the location `the storage entry "otis_dio_folded_categories", field "[0]"`.

### Unsent prompts

- After `save_unsent_prompt("c1", "hello")`, `otis_dio_unsent_prompt_c1` holds the string `"hello"` and `read_unsent_prompt("c1")` answers `"hello"`.
- With no entry for `"c1"`, `read_unsent_prompt("c1")` answers `null`.
- After `save_unsent_prompt("c1", "hello")` and `save_unsent_prompt("c1", "   ")`, `otis_dio_unsent_prompt_c1` is absent.
- After `save_unsent_prompt("c1", "hello")` and `remove_unsent_prompt("c1")`, `otis_dio_unsent_prompt_c1` is absent.
- After `save_unsent_prompt("c1", "one")` and `save_unsent_prompt("c2", "two")`, `remove_unsent_prompt("c1")` leaves `otis_dio_unsent_prompt_c2` holding `"two"`.

### Applying the preferences

- With `otis_dio_theme` holding `"dark"`, `apply_theme()` sets `document.documentElement.dataset.theme` to `"dark"`.
- With `otis_dio_theme` holding `"pastel"`, `apply_theme()` sets `document.documentElement.dataset.theme` to `"light"`.
- With `otis_dio_reading_font` holding `"dejavu_serif"`, `apply_font()` sets `--font-body` on the root to the `css_font_family` of the `dejavu_serif` entry of `reading_font_options`.
- With `otis_dio_font_size` holding `"large"`, `apply_font()` sets the root's `style.fontSize` to `"120%"`.
- With `otis_dio_language` holding `"espanol"`, `apply_document_language()` sets `document.documentElement.lang` to `"es"`.
- With `otis_dio_language` holding `"deutsch"`, `current_UI_strings()` answers `UI_strings_deutsch`.
- With `otis_dio_wide_column` absent, `toggle_wide_column({ name: "conversation" })` returns `true`, `otis_dio_wide_column` holds `"true"`, and the root carries `data-wide-column`.
- With `otis_dio_visual_representation` holding `"none"`, `build_visual_representation_scene_image("sit_with_me", "")` answers `null`.

### The prompt box

- With `otis_dio_prompt_box_maximized` holding `"true"`, a newly created prompt box carries the class `prompt-box-maximized`.
- A prompt box created on the Conversation page for a conversation with `otis_dio_unsent_prompt_<conversation_id>` holding `"draft"` shows `"draft"` in its textarea.
- With the API key stored, `start_conversation_turn` (`src/otis/conversation_turn.ts`) mocked, a prompt box whose `get_session` answers `begin_new_conversation_session(available_intents[0])`, the text `"hi"` in its textarea, and a click on Send, `start_conversation_turn` is called once, with an object that has exactly the keys `api_key`, `conversation_id`, `intent`, and `user_prompt`, whose `api_key` is `"sk-ant-test"` and whose `user_prompt` is `"hi"`.

### The log export overlay

- With `document.documentElement.lang` set to `"de"` and `otis_dio_language` absent, after `open_log_export_overlay()` the overlay's `h1` has the text `UI_strings_deutsch.log_export.page_heading`.
- With `otis_dio_folded_categories`, `otis_dio_watch_time_by_world`, and `otis_dio_expert_world_ids` each holding `not json`, and a handler registered with `register_storage_failure_handler`, after `open_log_export_overlay()` the document holds the overlay's `h1`, and the handler is not called.

### The Backup

The live localStorage for the next three items holds `otis_dio_usage_records` = `"[]"`, `otis_dio_cache_TTL` = `"1h"`, `otis_dio_anthropic_api_key` = `"sk-ant-live"`, `otis_dio_API_key_removal_flag` = `"true"`, `otis_dio_logging_enabled` = `"false"`, `otis_dio_thinking_visuals_gallery/settings/clouds_in_the_sky/style_a` = `"{}"`, and `unrelated_key` = `"x"`.

- `read_backed_up_local_storage()` answers exactly `{ "otis_dio_usage_records": "[]", "otis_dio_cache_TTL": "1h" }`.
- After `replace_backed_up_local_storage({ "otis_dio_cache_TTL": "5m" })`, `otis_dio_cache_TTL` is `"5m"`, `otis_dio_usage_records` is absent, and every other live key keeps its value.
- After `replace_backed_up_local_storage` with an archive holding `otis_dio_anthropic_api_key` = `"sk-ant-archived"`, `otis_dio_API_key_removal_flag` = `"false"`, `otis_dio_logging_enabled` = `"true"`, `otis_dio_thinking_visuals_gallery/settings/fractal_clouds/style_b` = `"{}"`, and `cache_TTL` = `"5m"`, the four live keys `otis_dio_anthropic_api_key`, `otis_dio_API_key_removal_flag`, `otis_dio_logging_enabled`, and `otis_dio_thinking_visuals_gallery/settings/clouds_in_the_sky/style_a` keep their live values, and neither `otis_dio_thinking_visuals_gallery/settings/fractal_clouds/style_b` nor `cache_TTL` exists.
- A record written through a store on the storage seam, for example conversation `"c1"`, is among the records `read_all_object_stores()` answers for its store.

### The restore validation

An archive that an item describes only by its `local_storage` has the `object_stores` `{}`.

- `assert_archived_state_valid` throws `Archive_validation_error` whose `location` starts with `the archived entry "otis_dio_usage_records"` for an archive whose `local_storage` holds `otis_dio_usage_records` = `"{}"`.
- An archive whose `local_storage` holds `otis_dio_folded_categories` as `[1]` is refused with `Archive_validation_error` at the location `the archived entry "otis_dio_folded_categories", field "[0]"`.
- An archive whose `local_storage` holds `otis_dio_expert_world_ids` as `"x"` is refused with `Archive_validation_error` at the location `the archived entry "otis_dio_expert_world_ids", field "record"`.
- An archive whose `local_storage` holds `otis_dio_watch_time_by_world` as `{"clouds_in_the_sky":"a"}` is refused with `Archive_validation_error` at the location `the archived entry "otis_dio_watch_time_by_world", field "clouds_in_the_sky"`.
- An archive whose `local_storage` holds `otis_dio_folded_categories` as `not json` is refused with `Archive_validation_error` at the location `the archived entry "otis_dio_folded_categories"`.
- An archive whose `local_storage` holds `otis_dio_unsent_prompt_c1` as `{` passes `assert_archived_state_valid`.
- An archive whose `local_storage` holds `otis_dio_theme` as `pastel` passes `assert_archived_state_valid`.
- An archive with empty object stores whose `local_storage` holds `unrelated_key` = `"{}"` passes `assert_archived_state_valid`.
- `assert_archived_state_valid({ local_storage: {}, object_stores: { notebooks: [{ pages: {} }] } })` throws an `Archive_validation_error` whose `location` is `the archived record notebooks[0], field "notebook_id"`.
- `assert_archived_state_valid({ local_storage: {}, object_stores: { person_information: [{ person_information_id: "other", content: "" }] } })` throws an `Archive_validation_error` whose `location` is `the archived record person_information[0], field "person_information_id"`.
- `assert_archived_state_valid({ local_storage: {}, object_stores: { notebooks: [{ notebook_id: "notebook", pages: { A: "1" } }], conversations: [<the record of conversation "c1">] } })` does not throw.

### The archive

- With `state` being `{ local_storage: { otis_dio_theme: "dark" }, object_stores: { conversations: [<the record of conversation "c1">], conversation_categories: [], notebooks: [], person_information: [], meetings: [], custom_styles: [], tool_results: [] } }`, `parse_backup_archive(await build_backup_archive(state, new Date("2026-01-01T00:00:00.000Z")))` answers a `state` deep-equal to `state`.
- In the same case, the answered `created_at` equals `new Date("2026-01-01T00:00:00.000Z")`.

### The personal data check

- With an empty localStorage and a fresh database, `is_any_personal_data_stored()` resolves to `false`.
- With the technical configuration keys stored, `is_any_personal_data_stored()` resolves to `false`.
- With `otis_dio_logging_enabled` as `"true"` and `otis_dio_thinking_visuals_gallery/settings/x` as `"{}"` stored, `is_any_personal_data_stored()` resolves to `false`.
- With `otis_dio_language` as `"en"` stored, `is_any_personal_data_stored()` resolves to `true`.
- With the flag set, `is_any_personal_data_stored()` resolves to `true`.
- With `otis_dio_onboarding_resume_step` as `"appearance"` stored, `is_any_personal_data_stored()` resolves to `true`.
- With a wrapped meeting stored and an empty localStorage, `is_any_personal_data_stored()` resolves to `true`.
- With the person information `""` stored and an empty localStorage, `is_any_personal_data_stored()` resolves to `true`.
- With a localStorage key `otis_x` that lacks the storage prefix stored, `is_any_personal_data_stored()` resolves to `false`.

### The schema

- `open_personal_data_database()` resolves to a database whose `name` is `"otis_dio_personal_data"` and whose `version` is `1`.
- After `open_personal_data_database()`, `objectStoreNames` holds exactly `conversations`, `conversation_categories`, `notebooks`, `person_information`, `meetings`, `custom_styles`, and `tool_results`.
- `conversations` has the key path `"conversation_id"`, and its `indexNames` hold exactly `by_category`, whose key path is `"category_id"`.
- `conversation_categories` has the key path `"category_id"` and no index.
- `notebooks` has the key path `"notebook_id"` and no index.
- `person_information` has the key path `"person_information_id"` and no index.
- `meetings` has the key path `"meeting_kind"` and no index.
- `custom_styles` has the key path `"style_id"` and no index.
- `tool_results` has the key path `["turn_id", "tool_use_id"]`, and its `indexNames` hold exactly `by_turn_id`.

### The conversation store

- `validate_stored_conversation` of the record of conversation `"c1"` answers a record deep-equal to its input.
- `validate_stored_conversation` of that record with `unknown_field: "x"` added answers a record without the property `unknown_field`.
- After `create_conversation({ conversation_id: "c1", intent_id: "learn_about", conversation_opening: { role: "user", content: "opening" } })`, the raw record under `"c1"` has exactly the keys `conversation_id`, `intent_id`, `created_at`, `conversation_opening`, and `turns`.
- With conversation `"a"` created at `"2026-03-01T00:00:00.000Z"`, conversation `"b"` at `"2026-01-01T00:00:00.000Z"`, and conversation `"c"` at `"2026-02-01T00:00:00.000Z"` stored, `read_all_conversations()` answers the ids `"b"`, `"c"`, `"a"`, in that order.
- `count_conversations()` on an empty store answers `0`.
- With conversations `"a"` and `"b"` stored, `count_conversations()` answers `2`.
- With `otis_dio_active_conversation_id` holding `"c1"` and conversation `"c1"` stored, `read_active_conversation()` answers conversation `"c1"`.
- With conversation `"c1"` stored and `otis_dio_unsent_prompt_c1` holding `"draft"`, after `delete_conversation("c1")`, `otis_dio_unsent_prompt_c1` is absent.
- With `otis_dio_unsent_prompt_missing` holding `"draft"` and no conversation `"missing"` stored, after `delete_conversation("missing")`, `otis_dio_unsent_prompt_missing` still holds `"draft"`.

### The conversation category store

- `build_category_record("  Deep   Sea ")` answers a record with exactly the keys `category_id`, `name`, and `created_at`, whose `name` is `"Deep Sea"`.
- After `create_category("Physics")`, the raw record under the answered `category_id` has exactly the keys `category_id`, `name`, and `created_at`.
- With category `"x"` named `"X"` created at `"2026-02-01T00:00:00.000Z"` and category `"y"` named `"Y"` created at `"2026-01-01T00:00:00.000Z"` stored, `read_all_categories()` answers `"y"`, then `"x"`.

### The notebook store

- `validate_stored_notebook({ notebook_id: "notebook", pages: { A: "1" } })` answers a record deep-equal to its input.
- `validate_stored_notebook({ notebook_id: "other", pages: {} })` throws a `Record_validation_error` whose `field_path` is `"notebook_id"`.
- `validate_stored_notebook({ pages: {} })` throws a `Record_validation_error` whose `field_path` is `"notebook_id"`.
- `read_notebook()` on an empty store answers `null`.
- After `write_notebook_page("Topic", "text")`, `read_notebook()` answers `{ notebook_id: "notebook", pages: { Topic: "text" } }`.
- After `write_notebook_page("A", "1")` and `write_notebook_page("B", "2")`, the `notebooks` store holds exactly one record, under the key `"notebook"`, whose `pages` are `{ A: "1", B: "2" }`.
- After `write_notebook_page("A", "1")` and `delete_notebook_page("A")`, `read_notebook()` answers `{ notebook_id: "notebook", pages: {} }`.
- `put_record({ store_name: "notebooks", record: { notebook_id: "other", pages: {} }, validate: validate_stored_notebook })`, with the record cast to `Stored_notebook`, rejects with a `Storage_failure` whose `location` is `a record put into store "notebooks", field "notebook_id"`.

### The person information store

- `validate_stored_person_information({ person_information_id: "person_information", content: "x" })` answers a record deep-equal to its input.
- `validate_stored_person_information({ person_information_id: "other", content: "x" })` throws a `Record_validation_error` whose `field_path` is `"person_information_id"`.
- `read_person_information()` on an empty store answers `null`.
- After `write_person_information("first")` and `write_person_information("second")`, `read_person_information()` answers `"second"`.
- In the same case, the `person_information` store holds exactly one record, under the key `"person_information"`.

### The meeting store and the meeting turn commit

- `validate_stored_meeting` of `{ meeting_kind: "meet_otis", wrapped: false, created_at: "2026-01-01T00:00:00.000Z", turns: [] }` answers a record deep-equal to its input.
- After `commit_meeting_turn({ meeting_kind: "meet_otis", turn: <a complete meeting turn>, closes_meeting: false, staged_steps: [] })`, `read_meeting("meet_otis")` answers a meeting with one turn and `wrapped` `false`.
- In the same case, the raw record under `"meet_otis"` has exactly the keys `meeting_kind`, `wrapped`, `created_at`, and `turns`.
- After two such `commit_meeting_turn` calls, the `meetings` store holds exactly one record, whose `turns` has length `2`.
- After `commit_meeting_turn` with `closes_meeting: true`, `read_meeting("meet_otis")` answers a meeting whose `wrapped` is `true`.

### The unwrapped-meeting discard

- With no meeting stored, `discard_unwrapped_meeting("meet_otis")` answers `null`.
- With an unwrapped meeting, the notebook page `A`, and the person information `"x"` stored, `discard_unwrapped_meeting("meet_otis")` answers `null`.
- In the same case, the stores `meetings`, `notebooks`, and `person_information` are empty afterwards.
- With a wrapped meeting stored, `discard_unwrapped_meeting("meet_otis")` answers a meeting whose `wrapped` is `true`.
- With a wrapped meeting and the notebook page `A` stored, after `discard_unwrapped_meeting("meet_otis")`, `read_notebook()` answers the pages `{ A: "1" }`.

### The turn write set and the turn commits

- On a new write set, after `apply_notebook_effect({ kind: "write", page_title: "A", content: "1" })`, `read_notebook_pages()` answers `{ A: "1" }`.
- In the same case, `read_notebook()` answers `null`.
- With the notebook page `A` stored, after `apply_notebook_effect({ kind: "delete", page_title: "A" })` on a new write set, `read_notebook_pages()` answers `{}`.
- On a new write set, after `write_person_information("x")`, `staged_steps()` has length `1`.
- In the same case, `read_person_information()` answers `null`.
- With conversation `"c1"` stored, after `stage_history_effect({ kind: "sort", conversation_id: "c1", title: "T", summary: "S", category: { kind: "new", name: "Physics" } })`, `read_history_snapshot("active")` answers exactly one category, named `"Physics"`, whose record has exactly the keys `category_id`, `name`, and `created_at`.
- In the same case, the snapshot's conversation `"c1"` carries that category's `category_id`.
- With conversations `"c1"` and `"c2"` and category `"x"` named `"X"` stored, `read_history_snapshot("c2")` answers both conversations, the category `"x"`, and `active_conversation_id` `"c2"`.
- With conversation `"c1"` stored and a write set that staged `apply_notebook_effect({ kind: "write", page_title: "A", content: "1" })` and `write_person_information("x")`, after `commit_conversation_turn({ conversation_id: "c1", turn: <a stored turn>, tool_results: [], staged_steps: write_set.staged_steps() })`, `read_notebook()` answers the pages `{ A: "1" }`.
- In the same case, `read_person_information()` answers `"x"`.
- With a write set that staged `apply_notebook_effect({ kind: "write", page_title: "A", content: "1" })`, after `commit_meeting_turn({ meeting_kind: "meet_otis", turn: <a complete meeting turn>, closes_meeting: false, staged_steps: write_set.staged_steps() })`, `read_notebook()` answers the pages `{ A: "1" }`.

### The tool storage and the tool bundles

- `direct_otis_tool_storage.read_notebook_pages()` on an empty store answers `{}`.
- After `direct_otis_tool_storage.apply_notebook_effect({ kind: "write", page_title: "A", content: "1" })`, `read_notebook()` answers the pages `{ A: "1" }`.
- After `direct_otis_tool_storage.write_person_information("x")`, `read_person_information()` answers `"x"`.
- `otis_tool_bundles(create_turn_write_set())` answers two bundles whose tool names are, in order, `notebook_page_titles`, `notebook_read_page`, `notebook_create_page`, `notebook_write_page`, `notebook_delete_page`, and `person_information_write`.
- After a tool use of `notebook_create_page` with `{ page_title: "A" }` through `notebook_tool_bundle(write_set).dispatch`, `write_set.read_notebook_pages()` answers `{ A: "" }`.
- After a tool use of `person_information_write` with `{ full_content: "x" }` through `person_information_tool_bundle(write_set).dispatch`, `write_set.staged_steps()` has length `1`.

### The conversation-history tools

- With conversations `"c1"` and `"active"` stored, a tool use of `conversation_history_overview` with `{ uncapped: true }` through `conversation_history_read_tool_bundle("active", write_set).dispatch` answers a text that contains `conversation_id: c1`.
- In the same case, the text does not contain `conversation_id: active`.
- With conversations `"c1"` and `"active"` stored, after a tool use of `conversation_history_sort` with `{ conversation_id: "c1", title: "T", summary: "S", category_name: "Physics" }` through `conversation_history_write_tool_bundle("active", write_set).dispatch` and `commit_conversation_turn({ conversation_id: "active", turn: <a stored turn>, tool_results: [], staged_steps: write_set.staged_steps() })`, `read_all_categories()` answers exactly one category, named `"Physics"`.
- In the same case, `read_conversation_by_id("c1")` answers `title` `"T"`, `summary` `"S"`, and the `category_id` of that category.

### The sort flow

`open_sort_conversation_dialog` (`src/conversation_history/sort_conversation_dialog.ts`) is mocked in every item.

- With conversation `"c1"`, category `"x"` named `"X"` created at `"2026-02-01T00:00:00.000Z"`, and category `"y"` named `"Y"` created at `"2026-01-01T00:00:00.000Z"` stored, and the dialog mocked to resolve `{ action: "cancel" }`, `run_sort_conversation_flow("c1")` hands the dialog `categories` with the ids `"y"`, `"x"`, in that order.
- With conversation `"c1"` stored and the dialog mocked to resolve `{ action: "sort", title: "T", summary: "S", category: { kind: "new", name: "Physics" } }`, `run_sort_conversation_flow("c1")` answers `"sorted"`.
- In the same case, `read_all_categories()` answers exactly one category, named `"Physics"`.
- In the same case, `read_conversation_by_id("c1")` answers the `category_id` of that category.
- With conversations `"c1"` and `"c2"` and category `"x"` named `"X"` stored, the API key stored, `request_sort_proposal` (`src/conversation_history/sort_proposal.ts`) mocked, and the dialog mocked to call its `request_proposal` option once and then resolve `{ action: "cancel" }`, `request_sort_proposal` receives, as its third argument, the conversations `"c1"` and `"c2"`.
- In the same case, `request_sort_proposal` receives, as its fourth argument, exactly the category `"x"`.

### The title and category line

- With category `"x"` named `"Physics"` stored, `show_title_and_category` of `create_conversation_title_and_category()` for conversation `"c1"` with `category_id` `"x"` sets the category line's text to `"Physics"`.
- With no category stored, `show_title_and_category` for conversation `"c1"` with `category_id` `"x"` sets the category line's text to `"Unsorted"`.

### The conversation session

- `begin_new_conversation_session(available_intents[0])` followed by `persist_if_needed()` stores a conversation under `get_conversation_id()` whose raw record has exactly the keys `conversation_id`, `intent_id`, `created_at`, `conversation_opening`, and `turns`.

### The earned history intent

- `has_any_conversation(async () => 2)` answers `true`.
- `has_any_conversation(async () => 0)` answers `false`.
- With conversation `"c1"` stored, `has_any_conversation()` answers `true`.
- With no conversation stored, `has_any_conversation()` answers `false`.

### The listener taste

- With the person information `"calm"` and the notebook pages `{ Listening: "jazz", Other: "x" }` stored, `read_listener_taste()` answers `"calm\n\njazz"`.
- With the person information `"P"` stored and no notebook, `read_listener_taste()` answers `"P"`.

### The recall context

- `assemble_recall_context("x", { notebook_id: "notebook", pages: { A: "1", B: "2" } })` answers an object with exactly the keys `person_information` and `notebook_page_titles`, deep-equal to `{ person_information: "x", notebook_page_titles: ["A", "B"] }`.
- `assemble_recall_context(null, null)` answers `{ person_information: null, notebook_page_titles: null }`.
- `assemble_recall_context(null, { notebook_id: "notebook", pages: {} })` answers `{ person_information: null, notebook_page_titles: null }`.
- With the person information `"x"` and the notebook page `A` stored, `build_recall_context()` answers `{ person_information: "x", notebook_page_titles: ["A"] }`.

### The conversation turn

Every item uses the turn setup.

- The turn's result is `{ kind: "reply_ready" }`.
- With `otis_dio_language` holding `"deutsch"`, the mocked `run_otis_turn` receives `language_hint` `"German"`.
- With `otis_dio_language` absent, the mocked `run_otis_turn` receives `language_hint` `"English"`.
- With the person information `"Ada likes tides"` stored, the mocked `run_otis_turn` receives a `recall_message` whose `content` contains `Ada likes tides`.
- With the mocked `run_otis_turn` calling `compose_tool_bundles(options.tool_bundles).dispatch` with a tool use of `notebook_create_page` with `{ page_title: "A" }` before it answers, the turn's result is `{ kind: "reply_ready" }`.
- In the same case, `read_notebook()` answers the pages `{ A: "" }` after the turn.
- With `otis_dio_unsent_prompt_c1` holding `"draft"`, after the turn has ended in `reply_ready`, `otis_dio_unsent_prompt_c1` is absent.
- With `otis_dio_unsent_prompt_c1` holding `"draft"` and `run_otis_turn` mocked to answer `{ status: "reply_empty", entries: [], content_block_types: [], messages: [], message_id: null }`, the turn's result is `{ kind: "reply_failed", reply_status: { status: "reply_empty", content_block_types: [] } }`.
- In the same case, `otis_dio_unsent_prompt_c1` still holds `"draft"`.

### The custom styles

- `build_custom_style_record({ style_id: "s1", world_id: "fractal_clouds", display_name: "Mine", hotkey: undefined, created_at: "2026-01-01T00:00:00.000Z", image_blob: new Blob(["x"]), settings: {} })` answers a record with exactly the keys `style_id`, `world_id`, `display_name`, `created_at`, `image_blob`, and `settings`.
- `validate_stored_custom_style` of that record answers a record deep-equal to it.
- After `save_new_custom_style({ world_id: "fractal_clouds", display_name: "Mine", hotkey: undefined, settings: {}, image_blob: new Blob(["x"]) })`, `all_custom_styles()` holds one entry, whose `display_name` is `"Mine"`.
- In the same case, `read_all_custom_styles()` answers one record, whose `display_name` is `"Mine"`.
- With the styles `"s1"` created at `"2026-02-01T00:00:00.000Z"` and `"s2"` created at `"2026-01-01T00:00:00.000Z"` stored with `put_custom_style`, after `load_custom_styles()`, `all_custom_styles()` answers `"s2"`, then `"s1"`.
- On an install without the personal data database, after `load_custom_styles()`, `indexedDB.databases()` lists `otis_dio_personal_data`.
- With `open_custom_style_dialog` (`src/thinking_visuals/custom_style_dialog.ts`) mocked to resolve `{ action: "save", display_name: "Mine", hotkey: undefined, image_blob: new Blob(["x"]) }`, `begin_save_new(document.body, "fractal_clouds", {})` answers `{ kind: "saved", style_id }`, whose `style_id` is the `style_id` of the one record `read_all_custom_styles()` answers.

### The dev console helpers

Each helper is installed with its `install_*` function and `install_otis_console`, and called through `window.otis`; `console.log` is observed through a spy.

- With category `"x"` named `"Physics"` and conversation `"c1"` with `title` `"Sea"` and `category_id` `"x"` stored, `otis.list_conversations()` logs exactly the one string `c1  2026-01-01T00:00:00.000Z  [Physics]  Sea`.
- With nothing stored, `otis.list_conversations()` logs exactly the one string `No conversations stored yet.`.
- With the notebook pages `{ A: "1" }` stored, `otis.dump_notebook()` calls `console.log` with `"══ notebook ══"`, `{ page_count: 1 }`, and `{ A: "1" }`.
- With the person information `"x"` stored, `otis.dump_notebook()` calls `console.log` with `"══ Who I'm thinking with ══"` and `"x"`.
- With nothing stored, `otis.dump_notebook()` calls `console.log` with `"No 'Who I'm thinking with' stored yet."`, and then with `"No notebooks stored yet."`.
- With an unwrapped meeting stored, `otis.dump_meetings()` logs a text whose first line is `══ meet_otis — 1 turn(s), open ══`.

### The onboarding completion flag

- With an empty localStorage, `read_onboarding_completion_flag()` answers `false`.
- With the flag set, `read_onboarding_completion_flag()` answers `true`.
- With `otis_dio_onboarding_completion_flag` as `"yes"`, `read_onboarding_completion_flag()` answers `false`.
- With `otis_dio_onboarding_completion_flag` as `"TRUE"`, `read_onboarding_completion_flag()` answers `false`.
- After `set_onboarding_completion_flag()`, `localStorage.getItem("otis_dio_onboarding_completion_flag")` answers `"true"`.
- After `set_onboarding_completion_flag()`, `read_backed_up_local_storage()` holds the key `otis_dio_onboarding_completion_flag` with the value `"true"`.

### The initial route

- With an empty localStorage, `determine_initial_route()` answers `{ name: "technical_config" }`.
- With the flag set and no API key stored, `determine_initial_route()` answers `{ name: "technical_config" }`.
- With the API key stored, `determine_initial_route()` answers `{ name: "onboarding", step: "language" }`.
- With the API key stored and `otis_dio_onboarding_resume_step` as `"appearance"`, `determine_initial_route()` answers `{ name: "onboarding", step: "appearance" }`.
- With the API key stored and `otis_dio_onboarding_resume_step` as `"visual_representation"`, `determine_initial_route()` answers `{ name: "onboarding", step: "visual_representation" }`.
- With the API key stored and `otis_dio_onboarding_resume_step` as `"welcome"`, `determine_initial_route()` answers `{ name: "onboarding", step: "welcome" }`.
- With the API key stored and `otis_dio_onboarding_resume_step` as `"meet_otis"`, `determine_initial_route()` answers `{ name: "onboarding", step: "meet_otis" }`.
- With the API key stored and `otis_dio_onboarding_resume_step` as `"name"`, `determine_initial_route()` answers `{ name: "onboarding", step: "language" }`.
- With the API key stored and `otis_dio_onboarding_resume_step` as `"language"`, `determine_initial_route()` answers `{ name: "onboarding", step: "language" }`.
- With the API key stored, the flag set, and `otis_dio_onboarding_resume_step` as `"meet_otis"`, `determine_initial_route()` answers `{ name: "home" }`.
- With the API key stored and the flag set, `determine_initial_route()` answers `{ name: "home" }`.
- With the API key stored, the flag set, and `otis_dio_active_conversation_id` as `"c1"`, `determine_initial_route()` answers `{ name: "conversation" }`.
- With the API key stored, `otis_dio_onboarding_completion_flag` as `"yes"`, and `otis_dio_active_conversation_id` as `"c1"`, `determine_initial_route()` answers `{ name: "onboarding", step: "language" }`.

### The onboarding steps

- `render_onboarding_step(mount_point, navigate, "language")` leaves `otis_dio_onboarding_resume_step` absent.
- `render_onboarding_step(mount_point, navigate, "appearance")` stores `otis_dio_onboarding_resume_step` as `"appearance"`.
- `render_onboarding_step(mount_point, navigate, "visual_representation")` stores `otis_dio_onboarding_resume_step` as `"visual_representation"`.
- `render_onboarding_step(mount_point, navigate, "welcome")` stores `otis_dio_onboarding_resume_step` as `"welcome"`.
- `render_onboarding_step(mount_point, navigate, "meet_otis")` stores `otis_dio_onboarding_resume_step` as `"meet_otis"`.
- On the language step, a click on the first language button calls `navigate` once, with `{ name: "onboarding", step: "appearance" }`.
- After that click, localStorage holds `otis_dio_language` as the `id` of the first entry of `locale_options`.
- On the appearance step, a click on the forward step calls `navigate` once, with `{ name: "onboarding", step: "visual_representation" }`.

### Meet Otis

The step is rendered with `render_meet_otis_step`.

- With a wrapped meeting stored, the meet-Otis step shows its forward step `Continue` with `hidden` `false`.
- With no meeting stored, the meet-Otis step shows its forward step `Continue` with `hidden` `true`.
- With no meeting stored and an empty localStorage, the meet-Otis step shows a `textarea` inside a composer whose `hidden` is `false`.
- With a wrapped meeting stored and `otis_dio_onboarding_resume_step` as `"meet_otis"`, a click on `Continue` stores `otis_dio_onboarding_completion_flag` as `"true"`.
- In the same case, the click removes `otis_dio_onboarding_resume_step`.
- In the same case, the click calls `navigate` once, with `{ name: "home" }`.
- With `otis_dio_visual_representation` holding the id of an entry of `visual_representations` whose scenes resolve, the scene image's `alt` is "Otis sits beside you, taking in who you are as you first meet.".

### The meeting turn

The mocked `run_otis_turn` is used in every item, the API key is stored, and the step is rendered with `render_meet_otis_step`.

- With no person information stored, after the step has loaded, `read_person_information()` answers `""`.
- With an unwrapped meeting, the notebook page `A`, and the person information `"x"` stored, after the step has loaded, `read_notebook()` answers `null`.
- In the same case, `read_person_information()` answers `""`.
- With `otis_dio_language` holding `"deutsch"`, a Send of the typed text `"hello"` makes the mocked `run_otis_turn` receive `language_hint` `"German"`.
- After a Send of the typed text `"hello"` has settled, `read_meeting("meet_otis")` answers a meeting with one turn whose `user_message` is `"hello"`.

### The fixed actions

- With an empty localStorage, `mount_route_fixed_actions({ name: "technical_config" }, navigate)` leaves the slot `top_left` without a button.
- In the same case, the slot `top_right` holds no button.
- With the flag set, `mount_route_fixed_actions({ name: "technical_config" }, navigate)` places one button labelled "Home" in the slot `top_left`.
- In the same case, the slot `top_right` holds one button labelled "Configuration".
- With the flag set and `otis_dio_onboarding_resume_step` as `"meet_otis"`, `mount_route_fixed_actions({ name: "technical_config" }, navigate)` places one button labelled "Home" in the slot `top_left`.
- With `otis_dio_onboarding_completion_flag` as `"yes"`, `mount_route_fixed_actions({ name: "technical_config" }, navigate)` leaves the slot `top_left` without a button.
- With an empty localStorage, `mount_route_fixed_actions({ name: "appearance" }, navigate)` places one button labelled "Home" in the slot `top_left` and one labelled "Configuration" in the slot `top_right`.

### The Technical configuration page

The page is rendered with `render_technical_config_page`.

- When the check answers `false`, the page holds an `h2` with the text "Restore a backup" followed by the restore control's button "Restore from a backup file…".
- When the check answers `true`, the page holds no `h2` with the text "Restore a backup".
- When the check fails, the page holds no `h2` with the text "Restore a backup".
- When the check fails, the page holds the `textarea` `#anthropic_api_key_input`.
- When the check answers `false`, `document.activeElement` is `#anthropic_api_key_input` once the page is shown.
- When the check fails, `document.activeElement` is `#anthropic_api_key_input` once the page is shown.
- While the check is held open, the mount point holds no element.
- When the check held open resolves to `false`, the mount point holds, in this order, the `h1` "Technical Configuration", the `h2` "Anthropic API Key", `#anthropic_api_key_input`, the button "Test", a `p`, the `h2` "Caching", a `label`, a `section`, the `h2` "Restore a backup", and the restore control.
- When `mount_point.replaceChildren()` runs while the check is held open and the check then resolves to `false`, the mount point holds no element.

### Boot

- Importing `src/main.ts` with a document that holds `<div id="app">`, the API key stored, and `otis_dio_folded_categories` holding `not json` shows no heading "Stored data could not be read".
- In the same case, the mount point shows one button per entry of `locale_options`, the language step.

### Home

- With the API key stored and nothing else, `render_home_page(mount_point, navigate)` never calls `navigate`, and once its reads have answered, the mount point holds the `h1` "Otis".
- With conversations `"c1"` and `"c2"` stored, `render_home_page` renders two elements with the class `home-shelf__row`.

### Conversation start

- With the API key stored and nothing else, `render_conversation_start_page(mount_point, navigate)` never calls `navigate`, and once `earned_intents_to_show` has answered, the mount point holds the `h1` "Start a new conversation".
- With the mocked `run_otis_turn` and the API key stored, on Conversation start a click on an intent button, the text "hi" in the prompt box, and a click on Send call `navigate` once, with `{ name: "conversation" }`.

### The Appearance page

- With the API key stored and nothing else, `render_appearance_page(mount_point, navigate)` never calls `navigate`, and the mount point holds the `h1` "Appearance".
- `src/pages/appearance_page.ts` exports `render_appearance_page`.

### The Configuration page

- `render_config_hub_page` renders, in this order, the buttons "Appearance", "Technical Configuration", "Backup and restore", "Re-read the intro", the link "Manual", and the button "Diagnostics log".

### Interface texts

- `UI_strings_english.backup_restore.backup_explanation` is "A backup holds everything Otis stores in this browser: your conversations, notebook, custom styles, and settings. The API key and the diagnostics log are not included."
- `UI_strings_deutsch.backup_restore.backup_explanation` is "Ein Backup enthält alles, was Otis in diesem Browser speichert: deine Konversationen, dein Notizbuch, deine eigenen Stile und deine Einstellungen. Der API-Key und das Diagnose-Log sind nicht enthalten."
- `UI_strings_espanol.backup_restore.backup_explanation` is "Una copia de seguridad contiene todo lo que Otis guarda en este navegador: tus conversaciones, tu cuaderno, tus estilos personalizados y tus ajustes. La clave de API y el registro de diagnóstico no se incluyen."
- The text of `UI_strings_english.backup_restore.confirm_overwrite(new Date(0))` after its first `\n\n` is "Everything Otis currently stores in this browser — your conversations, notebook, custom styles, and settings — will be replaced. This cannot be undone."
- The text of `UI_strings_deutsch.backup_restore.confirm_overwrite(new Date(0))` after its first `\n\n` is "Alles, was Otis derzeit in diesem Browser speichert — deine Konversationen, dein Notizbuch, deine eigenen Stile und deine Einstellungen — wird ersetzt. Das lässt sich nicht rückgängig machen."
- The text of `UI_strings_espanol.backup_restore.confirm_overwrite(new Date(0))` after its first `\n\n` is "Todo lo que Otis guarda actualmente en este navegador — tus conversaciones, tu cuaderno, tus estilos personalizados y tus ajustes — se sustituirá. Esto no se puede deshacer."
- `UI_strings_english.onboarding.meet_otis.scene_alt` is "Otis sits beside you, taking in who you are as you first meet."
- `UI_strings_deutsch.onboarding.meet_otis.scene_alt` is "Otis sitzt neben dir und nimmt beim ersten Kennenlernen wahr, wer du bist."
- `UI_strings_espanol.onboarding.meet_otis.scene_alt` is "Otis está sentado a tu lado, descubriendo quién eres en este primer encuentro."
- `read_otis_manual_tool.description` starts with "Read the manual for this app — the manual the person can open for themselves."

### The renames

- With a ruse entry whose `result` is `{ outcome: "ok", record: { faulty_statement: "F" } }`, `ruse_generator_entry_renderer.to_person(entry)` answers `"F"`.
- `render_entries_to_person([<that entry with tool_name set to ruse_generator_tool_name>])` answers `["F"]`.

### Not carried over

Each item names the plan it comes from and the rule that deletes it.

- `Tasks/the_storage_prefix.md`, Storage names: no file under `src/` contains the working title in any letter case. Rule absence check.
- `Tasks/the_storage_prefix.md`, The Backup and `tabula_rasa`: the live keys, archive keys, and databases named with the working title. Rule test data; the items are carried with the neutral keys `unrelated_key` and `cache_TTL` and the neutral database `unrelated_database`.
- `Tasks/the_storage_prefix.md`, Not asserted: `users_storage_key` equals `"otis_dio_users"`, and the restore refuses a malformed `otis_dio_users` entry. Rule stored shape.
- `Tasks/the_storage_prefix.md`, Not asserted: after `set_current_user("user_a")`, `otis_dio_current_user_id` holds `"user_a"`. Rule stored shape.
- `Tasks/the_storage_prefix.md`, Not asserted: sessionStorage holds `otis_dio_onboarding_user_id` after `begin_or_resume_onboarding_user()`, and `tabula_rasa` leaves it in place. Rule stored shape and rule sessionStorage.
- `Tasks/the_storage_prefix.md`, Not asserted: `session_state_key_prefix` equals `"otis_dio_session_state."`, and the restore refuses a malformed session state entry. Rule stored shape.
- `Tasks/the_storage_prefix.md`, Not asserted: `unsent_prompts_key_prefix` equals `"otis_dio_unsent_prompts."`, and the restore refuses a malformed entry under it. Rule stored shape.
- `Tasks/one_entry_per_stored_value.md`: each preference write stores its value while no roster record and no `otis_dio_current_user_id` exist; `set_active_conversation_id("c1")` stores `"c1"` while no `otis_dio_current_user_id` exists; `save_unsent_prompt("c1", "hello")` stores the text while no `otis_dio_current_user_id` exists. Rule stored shape; every write item above starts from a localStorage without those keys.
- `Tasks/one_entry_per_stored_value.md`, The restore: an archive holding `otis_dio_session_state.u1` as `{` passes. Rule stored shape.
- `Tasks/one_entry_per_stored_value.md`, Not asserted: the roster, with `validate_stored_user`, `validate_stored_user_roster`, `append_new_user`, `update_current_user`, and the restore's validation of `otis_dio_users`. Rule stored shape.
- `Tasks/one_entry_per_stored_value.md`, Not asserted: `delete_user` and what it leaves in localStorage. Rule stored shape.
- `Tasks/one_entry_per_stored_value.md`, Not asserted: `determine_initial_route` and `current_user_past_onboarding`, the guards, and the user id `create_prompt_box` passes to `start_conversation_turn`. Carried in their final form in The initial route, The fixed actions, Home, Conversation start, The Appearance page, The conversation turn, The recall context, Meet Otis, and The prompt box; no rule deletes them.
- `Tasks/the_database_without_users.md`: the precondition "a current user exists" of the items in Home and the conversation session, The earned history intent, The listener taste, The recall context, The conversation turn, The meeting turn, and The dev console helpers. Rule test data; the items are carried without it.
- `Tasks/the_database_without_users.md`, The conversation store: `validate_stored_conversation` of the record with `user_id: "u1"` added answers a record without `user_id`. Rule test data; carried with the neutral field `unknown_field`.
- `Tasks/the_database_without_users.md`, The notebook store and The restore: `validate_stored_notebook({ user_id: "u1", pages: {} })` and the archived notebook `{ user_id: "u1", pages: {} }`. Rule test data; carried with `{ pages: {} }`.
- `Tasks/the_database_without_users.md`, Home and the conversation session: the raw record has no key `user_id`. Rule absence check; carried as the exact set of keys in The conversation session.
- `Tasks/the_database_without_users.md`, The custom styles: one style stored and no `otis_dio_current_user_id`, after `load_custom_styles()`, `all_custom_styles()` has length `1`. Rule stored shape; the ordering item in The custom styles loads from the same state.
- `Tasks/the_database_without_users.md`, Not asserted: `delete_user`, the Users page, the name step, and the reloads of the custom styles cache they trigger. Rule stored shape.
- `Tasks/the_database_without_users.md`, Not asserted: the effects of the in-between state, several users that see the same records and a second onboarding that finds the wrapped meeting. Rule stored shape.
- `Tasks/onboarding_without_users.md`, The initial route: with the API key stored and an old roster stored, `determine_initial_route()` answers the language step. Rule test data.
- `Tasks/onboarding_without_users.md`, The onboarding steps: after the language click, localStorage holds no key `otis_dio_users` and sessionStorage holds no key. Rule absence check and rule sessionStorage.
- `Tasks/onboarding_without_users.md`, The fixed actions: with an old roster stored and no flag, the slot `top_left` holds no button. Rule test data.
- `Tasks/onboarding_without_users.md`, The trace check: with an old roster stored, the check resolves to `true`. Rule test data; the other items are carried in The personal data check, under the term "personal data".
- `Tasks/onboarding_without_users.md`, The Technical configuration page: with an old roster stored, when the check answers `false`, the page holds the restore heading. Rule test data.
- `Tasks/onboarding_without_users.md`, Boot: `otis_dio_users` as `"not json"`. Rule test data; carried in Boot with a malformed `otis_dio_folded_categories`, which only Home reads.
- `Tasks/onboarding_without_users.md`, The guards: `list_conversations` never logs "No current user."; the Appearance page holds no `#username_input` and no `h2` "Username"; the conversation start item's "no roster". Rule absence check; the positive parts are carried.
- `Tasks/onboarding_without_users.md`, The Configuration page and the routes: `render_config_hub_page` renders no element with the text "Users". Rule absence check; the exact order of the entries is carried.
- `Tasks/onboarding_without_users.md`, The storage seam: sessionStorage holding `otis_dio_x` leaves `read_string_entry` at `null`, and `write_string_entry` leaves sessionStorage without the key. Rule sessionStorage; the localStorage parts are carried in The storage seam: string entries.
- `Tasks/onboarding_without_users.md`, The storage seam: no file under `src/` outside `src/dev/lab/` contains the text `sessionStorage`. Rule absence check.
- `Tasks/onboarding_without_users.md`, The Backup: `assert_archived_state_valid({ local_storage: { otis_dio_users: "not json" }, object_stores: {} })` does not throw. Rule test data; entries without a validator are carried in The restore validation.
- `Tasks/onboarding_without_users.md`, Interface texts: none of the three catalogs has the key `users`, `create_user`, `config_hub.users`, or `appearance.name_heading`; `read_otis_manual_tool.description` does not contain "end-user". Rule absence check.
- `Tasks/onboarding_without_users.md`, The renames and the deleted files: none of the deleted files exists; no file under `src/` outside `src/dev/lab/` matches the identifiers of the removed user; no file under `src/` outside `src/dev/lab/` contains "end-user", "user-tunable", "user-selectable", "user band", or "user settings". Rule absence check.

## Out of scope

- The other steps of `Milestones/one_install_one_person.milestone.md`. This plan does not plan them and does not remove code they own.
- "The storage prefix" is built. Its code under `src/` is the state the asserted behaviours describe.
- "One entry per stored value" is built. Its code under `src/` is the state the asserted behaviours describe.
- "The database without users" is built. Its code under `src/` is the state the asserted behaviours describe.
- "Onboarding without users" is built. Its code under `src/` is the state the asserted behaviours describe.
- `Milestones/one_install_one_person.milestone.md` and `Status.md`, which the main model updates at the close.
