# One install, one person

One install of Otis 2 belongs to one person: there are no users, no username, and no Users page, and onboarding runs once per install. In the code, every storage key and database name carries the storage prefix `otis_dio_`, every value in localStorage has its own entry, no stored record, key, or identifier refers to a user, and the working title appears in no file of the repository.

## Terminology

- Personal data database, `otis_dio_personal_data` — the IndexedDB database that holds every object store of the person's data; it replaces the database `thinking_machines`.
- Log database, `otis_dio_log` — the IndexedDB database of the diagnostics log; it replaces `thinking_machines_log`.
- Onboarding completion flag, `otis_dio_onboarding_completion_flag` — the localStorage string entry that holds `"true"` once onboarding is complete.
- Preference — one of the ten values the person chooses: `language`, `theme`, `visual_representation`, `reading_font`, `code_font`, `font_size`, `expert_world_ids`, `blank_screen_color`, `wide_column`, and `prompt_box_maximized`; `watch_time_by_world`, which the app accumulates, is none.
- Personal data — every localStorage key the Backup takes, other than the keys `src/storage/technical_config_storage.ts` owns, and every record in any object store of the personal data database.
- Working title — the name "Thinking Machines", in any spelling and letter case: `thinking_machines`, `Thinking_Machines`, `Thinking Machines`, `thinking-machines`, `ThinkingMachines`.

## Facts

### Storage names

- The restore selects the validator of a JSON entry by exact key, through `JSON_entry_validators`: the usage records, the expert worlds, the watch time, and the folded categories (`src/backup/archive_validation.ts`).
- `create_object_stores` runs only when the database does not exist; `open_personal_data_database` refuses every other stored version (`src/storage/indexed_db.ts`). `database_version` is 1.

### Stored values

- `otis_dio_folded_categories` is first read when Home renders (`render_home`, `src/pages/home_page.ts`). `otis_dio_watch_time_by_world` is read before Conversation start shows its buttons (`earned_intents_to_show`, `src/otis/dynamic_intents.ts`). `otis_dio_expert_world_ids` is read when a thinking visual's panels open (`create_world_panels`, `src/thinking_visuals/panels/world_panels.ts`).
- Each read in `src/storage/technical_config_storage.ts` answers the default for a stored string it does not recognise, never writes the default back, and logs nothing.
- The Backup takes every `otis_dio_` localStorage key except the API key, the API key removal flag, the logging flag, and the dev gallery's keys (`is_backed_up_local_storage_key`, `src/backup/persisted_state_transfer.ts`). Of the keys `src/storage/technical_config_storage.ts` owns, it takes `otis_dio_cache_enabled`, `otis_dio_cache_TTL`, `otis_dio_otis_model`, `otis_dio_otis_reasoning_effort`, and `otis_dio_model_selection_revealed`.

### The database

- The Backup reads each object store with `getAll()`, which returns the records without their keys, and the restore writes each record with `store.put(record)` and no key argument (`read_all_object_stores`, `replace_all_object_stores`, `src/backup/persisted_state_transfer.ts`).
- Booting an install that holds nothing creates the database: `src/main.ts` calls `load_custom_styles`, which reads `custom_styles` through the storage seam.

### Onboarding

- The meet-Otis step shows `Continue` only when the meeting is wrapped (`continue_button.hidden = !wrapped`, `initialize_meet_otis_step`).
- Home is reached through the initial route, the meet-Otis `Continue`, the Home fixed action, and the Conversation page when no active conversation exists (`initialize_conversation_page`, `src/pages/conversation_page.ts`).
- The alt texts of the scenes are catalog keys: `onboarding.welcome.scene_alt`, `onboarding.meet_otis.scene_alt`, `conversation.looking_into_the_distance_alt`, and `conversation.turning_to_you_alt`.

### Tests

- The plan `Tasks/test_reconciliation.md` asserts, under Preferences, that a stored `"Soki"` reads as `"soki"`, while its "Rule stored shape" deletes every behaviour that exists only for a stored shape nothing writes.
- After the run of Test reconciliation, test files passed on fixtures in shapes nothing writes, for example the default turn of `raw_turn()` in `tests/storage/conversation_store.test.ts`, at `awaiting_reply` without `messages`, because the validators under `src/` accepted those shapes. The step changed no file under `src/` by decision.
- On 2026-09-27, the code under `src/` stopped reading the stored shapes that nothing writes (`Tasks/Notes/persisted_shape_check.md`, Shapes that nothing writes), without a plan. The test files that asserted or built on such a shape, or were in doubt, were deleted, not edited. The deleted files, each ending in `.test.ts`:
  - `tests/`: `initial_route`, `main`
  - `tests/anthropic/`: `side_call`, `tool_loop`
  - `tests/backup/`: `archive_validation`, `backup_archive`, `personal_data_check`, `restore_backup`
  - `tests/conversation_history/`: `abbreviated_transcript`, `conversation_history_overview`, `conversation_history_read_tools`, `conversation_history_write_tools`, `shelf`, `sort_conversation_flow`, `sort_proposal`
  - `tests/dev/`: `gallery_settings_storage_prefix`, `meeting_dump_console_helper`
  - `tests/diagnostics/`: `otis_log`
  - `tests/localisation/`: `UI_strings`
  - `tests/otis/`: `conversation_turn`, `otis_manual_tool`, `otis_prose_layers`, `realm_tools`, `ruse_generator_tool`, `run_otis_turn`, `soundscape_repertoire`, `system_notices`, `tool_entry_registry`, `turn_write_set`
  - `tests/pages/`: `appearance_page`, `conversation_page`, `onboarding/meet_otis_step`, `onboarding/meet_otis_unload_guard`
  - `tests/site_metadata/`: `site_metadata`
  - `tests/storage/`: `conversation_store`, `conversation_turn_commit`, `meeting_store`, `meeting_turn_commit`, `preference_store`, `seam/local_storage_seam_string_entries`, `seam/record_validation`, `storage_prefix`, `technical_config_storage`, `tool_result_store`, `unwrapped_meeting_discard`, `usage_records_store`
  - `tests/thinking_visuals/`: `custom_style_controller_save`, `custom_styles`, `thinking_visual_catalog`, `thinking_visual_content`
  - `tests/ui/`: `fixed_actions`
  - `tests/visual_representation/`: `visual_representation_catalog`

### Loose ends in the code and the files

- `Stored_reply_status` is no longer stored. It is defined in `src/storage/conversation_store.ts` and used by `Conversation_turn_result` (`src/otis/conversation_turn.ts`) and by `chat_notice_for` and `technical_detail_of` (`src/otis/system_notices.ts`).
- `conversation_history_write_entry_renderer.to_otis` falls back to "The change could not be made." for an error outcome without `detail` (`src/conversation_history/conversation_history_write_tools.ts`). Its `failure` always sets `detail`. `Tool_entry_result` keeps `detail` optional, because `ruse_generator_tool` writes error outcomes without it.
- `Tasks/Notes/update_and_migration.md` and `Tasks/Notes/persisted_shape_check.md` hold lines about Otis 1 and the code before Otis 2 without `[OBSOLETE]`, for example the Facts of `update_and_migration.md`, which cite `validate_stored_user` in `src/storage/user_store.ts`, a file that does not exist.
- `documentation/INDEX.md` does not list `platform/API_thinking_handling.md`, `platform/model_refusals.md`, `prose/Philosophy.md`, `prose/Why_is_Otis.md`, `soundscapes/authoring_notes/authoring_rules.md`, `soundscapes/authoring_notes/choosing_instincts.md`, or `Otis_Manual_writing_guidelines.md`. `Otis_Manual.md` is listed nowhere by decision (`documentation/Otis_Manual_writing_guidelines.md`).

## Decisions

### Storage names

- Every localStorage key and every IndexedDB database name carries the storage prefix `otis_dio_` (`prompts/Project_constraints.md`). A key is `otis_dio_` followed by its name after `thinking_machines.`.
- `otis_logging_enabled` is `otis_dio_logging_enabled`, and the dev gallery's keys carry the prefix as well.
- The Backup takes every `otis_dio_` localStorage key except the API key, the API key removal flag, the logging flag, and the dev gallery's keys, because the logging flag and the dev gallery's keys are outside the Backup by decision.
- The personal data database is opened by `open_personal_data_database`.
- `tabula_rasa` removes only `otis_dio_` localStorage keys and deletes only `otis_dio_` databases, because Otis 2 owns only the storage that carries its prefix, and the HTTP origin serves more than Otis 2. Its confirmation text names that reach.
- The `name` in `package.json` and in `package-lock.json` is `otis_dio`. `default_site_url` is `https://peopleoftheprompt.org/Otis_Dio/`.
- The working title appears in no file of the repository, apart from this milestone file and the plan files of its steps, which describe the code before the change. The repository's directory name is outside the repository's files.

### Stored values

- Each of the eleven fields of `Stored_user` other than `user_id` and `username` has its own localStorage entry, `otis_dio_` followed by the field name, because a single entry is readable and editable in the devtools on its own, and one read returns exactly the value it needs.
- A string or boolean preference is a string entry. Its read answers a value the build recognises, through the preference's resolver, or else the default, and never writes the default back. The first read of a present entry the build does not recognise writes one line to the diagnostics log per page load, because the reads run on every navigation and the browser log keeps only its most recent entries; an absent entry writes none, because it is the state of a fresh install.
- `otis_dio_expert_world_ids`, `otis_dio_watch_time_by_world`, and `otis_dio_folded_categories` are JSON entries and halt when malformed.
- The session state splits into three entries, because its three values have unrelated jobs: `otis_dio_active_conversation_id` and `otis_dio_onboarding_resume_step` are string entries, and `otis_dio_folded_categories` is a JSON entry. The terms "session state" and "active-conversation pointer" are removed; the value is the active conversation's id.
- Each unsent prompt is its own string entry, `otis_dio_unsent_prompt_<conversation_id>`, because every operation concerns one conversation, and a string entry cannot fail to parse. No function of the unsent prompts takes a user id.
- The readability check at boot is deleted, because each JSON entry is read by its own writer before it is written, and a failure that surfaces where the value is used keeps every path open that does not read it, typing a thought into the prompt box included.
- Accepted: a malformed `otis_dio_folded_categories` halts Home, and a malformed `otis_dio_watch_time_by_world` halts Conversation start, both before any typing.

### The database

- `user_id` is deleted from every record, key, and index, because a stored shape of Otis 2 does not break after its release, so the shape carries only what one person's data needs. In `conversations`, `conversation_categories`, and `custom_styles`, the field and the `by_user` index are deleted; `notebooks` and `person_information` are single-record stores; `meetings` is keyed by `meeting_kind`.
- `Stored_notebook` carries `notebook_id`, whose one value is `"notebook"`, and `Stored_person_information` carries `person_information_id`, whose one value is `"person_information"`. Each field is its store's key path, because the Backup carries records without their keys, so a key outside the record does not survive a restore. Each validator checks its field with `expect_one_of`, so a record under any other key fails on read and on write, and each store holds at most one record.
- No function of a store takes a user id, and no caller passes one.

### Onboarding

- The onboarding completion flag answers whether onboarding is complete. Any value other than `"true"` reads as not set. Meet Otis's `Continue` sets it. `determine_initial_route` reads it, and so do the Home and Configuration fixed actions on the Technical configuration page.
- Accepted: a lost flag runs onboarding again. Meet Otis finds its wrapped meeting and shows `Continue`, so nothing is discarded.
- Every onboarding step from `appearance` on saves its resume step, because nothing is held per tab. While the flag is not set, `determine_initial_route` routes to the saved resume step, else to `language`.
- The onboarding steps keep their order without `name`: `language`, `appearance`, `visual_representation`, `welcome`, `meet_otis`.
- The restore offer on the Technical configuration page appears while no personal data is stored. The check looks for emptiness only and validates nothing, because the existence of a database says nothing: booting an install that holds nothing creates the personal data database.
- The settings of the Technical configuration page are not personal data, because the person sets them again in a few clicks, and a restore replaces them with the values of the Backup.

### Users

- Deleted: the name step; the username field on the Appearance page; the Users page with its route `users`, its stylesheet, and its entry on the Configuration page; `src/storage/user_deletion.ts` and `src/storage/user_database_deletion.ts`; the roster with `Stored_user`; `current_user_id`; `onboarding_user_id`; the UI strings of the deleted pages and the deleted field in every catalog.
- The `session_storage` area of the storage seam is deleted with `onboarding_user_id`: `Browser_storage_area`, `select_storage_area`, and the `area` parameter of `read_string_entry`, `write_string_entry`, and `remove_entry`. The three functions use `window.localStorage` directly.
- Nothing replaces user deletion. Clearing the browser's site data erases the install.
- The guards that act on the absence of a current user are deleted with nothing in their place, because no page or function among them needs a person record, and no navigation during an unfinished onboarding reaches them.

### Names

- No identifier, comment, interface text, or documentation statement keeps a meaning of the removed user. An identifier built around a user is renamed after its effect or deleted with its code; for example, `apply_current_user_theme` is `apply_theme`. The message role `user` of the Anthropic API is the API's own word and outside this rule.
- `user_prompt` in `Stored_turn` and `user_message` in `Stored_meeting_turn` keep their names, because they name the text sent in the API's `user` role, and the API's words mark the seam between Otis and Anthropic.
- The documentation says "the person" wherever it means the person using the app, `documentation/Otis_Manual.md` included. `documentation/misc/` is not edited.

## Open decisions

- [OPEN] How the deleted test files are written again (Facts, Tests). Blocks: Test reconciliation.
- [OPEN] Where the result of the Test reconciliation run is recorded; the step says the run shows whether its shape holds, and no file records the result (Facts, Tests).
- [OPEN] The name and the module of `Stored_reply_status` (Facts, Loose ends in the code and the files).
- [OPEN] Whether `conversation_history_write_entry_renderer.to_otis` keeps its fallback for a missing `detail` (Facts, Loose ends in the code and the files).
- [OPEN] Which lines of `Tasks/Notes/update_and_migration.md` and `Tasks/Notes/persisted_shape_check.md` receive `[OBSOLETE]` (Facts, Loose ends in the code and the files).
- [OPEN] Which files under `documentation/` `documentation/INDEX.md` lists (Facts, Loose ends in the code and the files).

## Out of scope

- `Otis_Recommendations.md` and its recommendation of OS user accounts: the Manual's statements about several users are deleted, and nothing takes their place.
- The order of pages at first startup: Technical configuration, preload, and onboarding keep their order; only the checks for a current user change.
- The whitelist of unvaulted values in `Tasks/Notes/data_vaulting_map.md`: the storage seam keeps its rule, and the preferences follow the rule of the string entries.
- The version numbers: `database_version`, `log_database_version`, and `backup_format_version` are unchanged.
- Persona prose under `otis/`: persona authoring runs beside the milestone and is not a step.

## Steps

### The storage prefix

State: `built`. Plan: `Tasks/the_storage_prefix.md`.

Every storage key and database name carries `otis_dio_`, and the working title is deleted from the repository. The step carries out the Decisions under "Storage names". Documented in `documentation/platform/data_and_storage.md`, localStorage, IndexedDB, The storage seam, and What the backup holds.

- The sessionStorage key `onboarding_user_id` carries the prefix in this step; the step "Onboarding without users" deletes it.
- The keys that later steps restructure, the user roster, the session state, and the unsent prompts, receive only the prefix in this step.
- `package-lock.json` is regenerated with `npm install --package-lock-only` after the `name` in `package.json` has changed.
- The confirmation of `tabula_rasa` is "Delete every localStorage entry and every IndexedDB database whose name starts with otis_dio_? This cannot be undone."
- The documentation phase removes the working title from `documentation/` and from `Tasks/`, `documentation/Terminology.md` included.
- In `Tasks/Notes/update_and_migration.md`, the planned database `thinking_machines_OTIS_backups` is `otis_dio_backups`, because the storage prefix already names Otis.
- The seam boundary check (`tests/storage/seam_boundary.test.ts`) fails on the text `open_thinking_machines_database` outside the seam and its allowlist (`documentation/platform/data_and_storage.md`, The storage seam). After the rename, that text exists nowhere, and the check passes without guarding the opener. The plan's Asserted behaviours therefore state that the check fails on `open_personal_data_database` outside the seam and its allowlist, and Test reconciliation asserts it.
- After this step, the dev storage on localhost under the old names is cleared by hand once; `tabula_rasa` does not reach it.

### One entry per stored value

State: `built`. Plan: `Tasks/one_entry_per_stored_value.md`.

The ten preferences, the watch time, the three values of the session state, and each unsent prompt live in their own localStorage entries. The step carries out the Decisions under "Stored values", except the deletion of the readability check at boot. Documented in `documentation/platform/data_and_storage.md`, localStorage, Preferences, and Unreadable stored data.

- Each storage module is named after its entries: `src/storage/preference_store.ts` owns the ten preference entries, `src/storage/watch_time_by_world_store.ts` owns `otis_dio_watch_time_by_world`, `src/storage/active_conversation_id_store.ts` owns `otis_dio_active_conversation_id`, `src/storage/onboarding_resume_step_store.ts` owns `otis_dio_onboarding_resume_step`, and `src/storage/folded_categories_store.ts` owns `otis_dio_folded_categories`. `src/storage/session_state_store.ts` is deleted.
- The resolver of `blank_screen_color` recognises `^#[0-9a-f]{6}$`, the value format of its `<input type="color">`, and answers `#000000` for anything else.
- `src/storage/technical_config_storage.ts` keeps its reads, which log nothing.
- The restore selects validators for the three JSON entries `otis_dio_expert_world_ids`, `otis_dio_watch_time_by_world`, and `otis_dio_folded_categories`. The unsent prompts pass the restore unvalidated, as every string entry does.
- The roster keeps `user_id` and `username` until the step "Onboarding without users" deletes it.
- `delete_session_state` and `delete_unsent_prompts` are deleted, and `delete_user` no longer calls them.
- Renamed in this step: `apply_current_user_theme` to `apply_theme`; `apply_current_user_font` to `apply_font`; `apply_current_user_document_language` to `apply_document_language`; `read_active_conversation_pointer`, `set_active_conversation_pointer`, and `clear_active_conversation_pointer` to `read_active_conversation_id`, `set_active_conversation_id`, and `clear_active_conversation_id`; `read_folded_category_ids` to `read_folded_categories`.
- `read_effective_current_user` and `update_effective_current_user` lose their last callers and are deleted.
- `render_user_appearance_page` keeps its name while the Appearance page carries the username field; the step "Onboarding without users" renames it. The identifiers of the personal data database belong to the step "The database without users".
- The documentation phase renames `folded_category_ids` to `folded_categories` in `Tasks/Notes/data_vaulting_map.md`.
- The readability check at boot reads the roster and is deleted in the step "Onboarding without users".

### The database without users

State: `built`. Plan: `Tasks/the_database_without_users.md`.

`user_id` is deleted from every record, key, and index of the personal data database, and no store function takes a user id. The step carries out the Decisions under "The database". Documented in `documentation/platform/data_and_storage.md`, IndexedDB, The storage seam, and Data model; `documentation/otis/notebook.md`; `documentation/otis/prompt_composition.md`, The conversation; and `documentation/experience/custom_styles_plan.md`.

- `src/storage/user_database_deletion.ts` is deleted in this step, because it finds its rows through the `by_user` indexes and the `user_id` keys; `delete_user` no longer calls it.
- `gallery_user_id` is deleted with `src/thinking_visuals/custom_style_user.ts`.
- The index `by_created_at` is deleted with `conversations_created_at_index_name`, because nothing reads it, and deleting an index after the release is a breaking change.
- Renamed in this step:
  - `read_conversations_for_user` to `read_all_conversations`.
  - `count_conversations_for_user` to `count_conversations`.
  - `read_categories_for_user` to `read_all_categories`.
  - `read_custom_styles_for_user` to `read_all_custom_styles`.
  - `load_custom_styles_for_user` and `load_custom_styles_for_current_user` to one function, `load_custom_styles`.
- `language_hint` leaves `Otis_user_context`: `run_conversation_turn` and `submit_new_turn` read it as `language_hint_for_locale(read_language())`. What remains is what the recall message renders, and is named after it:
  - `Otis_user_context` to `Recall_context`.
  - `build_user_context_for_current_user` to `build_recall_context`.
  - `assemble_user_context` to `assemble_recall_context`.
  - The `user_context` variables and parameters to `recall_context`.
- Deleted in this step, because each loses its index, its last caller, or the `user_id` it reads:
  - `conversations_by_user_index_name`, `conversation_categories_by_user_index_name`, and `custom_styles_by_user_index_name`.
  - `read_records_by_index_key` and `count_records_by_index_key` in `src/storage/seam/database_seam.ts`. The operations `get_records_by_index_key` and `count_records_by_index_key` on `Storage_transaction_handle` stay.
  - `delete_records_with_key_prefix` on `Storage_transaction_handle`.
  - `username_by_user_id` and `owner_of` in the dev dump helpers, together with the owner in their output.
- New in `src/storage/seam/database_seam.ts`: `read_all_records` and `count_records`, a read and a count over a whole object store.
- Every other function in this area loses its `user_id` parameter and keeps its name.
- The comments in the files this step changes lose their meaning of a user in this step, for example "the user's conversations and categories" in `src/conversation_history/conversation_history_snapshot.ts` and "a user who has no record yet" in `src/storage/notebook_store.ts`.
- The guards that act on the absence of a current user keep their check until the step "Onboarding without users"; this step deletes only the passing of the id.
- `current_user_id` exists until the step "Onboarding without users"; no store function reads it.
- After this step, the dev database `otis_dio_personal_data` on localhost is cleared, because `create_object_stores` runs only on a database that does not exist. `tabula_rasa` clears it.

### Onboarding without users

State: `built`. Plan: `Tasks/onboarding_without_users.md`.

Onboarding runs once per install, ends with the onboarding completion flag, and knows no user; every part of the removed user is deleted. The step carries out the Decisions under "Onboarding", "Users", and "Names", and the deletion of the readability check at boot. Documented in `documentation/onboarding/onboarding.md`; `documentation/onboarding/meet_otis.md`; `documentation/experience/application_flow.md`, The whole journey, Pages and the router, and Fixed actions and inline controls; `documentation/platform/data_and_storage.md`, localStorage, Unreadable stored data, Data model, and Backup and restore; and `documentation/Otis_Manual.md`.

- `backup_restore.backup_explanation` is, in English, German, and Spanish:
  - "A backup holds everything Otis stores in this browser: your conversations, notebook, custom styles, and settings. The API key and the diagnostics log are not included."
  - "Ein Backup enthält alles, was Otis in diesem Browser speichert: deine Konversationen, dein Notizbuch, deine eigenen Stile und deine Einstellungen. Der API-Key und das Diagnose-Log sind nicht enthalten."
  - "Una copia de seguridad contiene todo lo que Otis guarda en este navegador: tus conversaciones, tu cuaderno, tus estilos personalizados y tus ajustes. La clave de API y el registro de diagnóstico no se incluyen."
- The paragraph of `backup_restore.confirm_overwrite` after the question is, in English, German, and Spanish:
  - "Everything Otis currently stores in this browser — your conversations, notebook, custom styles, and settings — will be replaced. This cannot be undone."
  - "Alles, was Otis derzeit in diesem Browser speichert — deine Konversationen, dein Notizbuch, deine eigenen Stile und deine Einstellungen — wird ersetzt. Das lässt sich nicht rückgängig machen."
  - "Todo lo que Otis guarda actualmente en este navegador — tus conversaciones, tu cuaderno, tus estilos personalizados y tus ajustes — se sustituirá. Esto no se puede deshacer."
- The alt text of the meet-Otis scene is the catalog key `onboarding.meet_otis.scene_alt`, because every alt text is translated, as a condition of making Otis accessible. It says "meet", because the meeting is not a conversation. In English, German, and Spanish:
  - "Otis sits beside you, taking in who you are as you first meet."
  - "Otis sitzt neben dir und nimmt beim ersten Kennenlernen wahr, wer du bist."
  - "Otis está sentado a tu lado, descubriendo quién eres en este primer encuentro."
- "end-user" is deleted from the description of `read_otis_manual_tool`.
- Every remaining identifier of the removed user is renamed or deleted. `render_user_appearance_page` is `render_appearance_page`, in `src/pages/appearance_page.ts`.
- The onboarding completion flag has its own module, `src/storage/onboarding_completion_flag_store.ts`, because each storage module is named after its entries.
- `render_technical_config_page` shows the page once the personal data check has answered, all at once, because nothing appears on a page after it is shown.
- Each "user" below means a person, neither the removed user nor the message role of the Anthropic API, and changes as listed. There is no search for more, and no text the step writes names a user.
  - `to_user` is `to_person`, and `render_entries_to_user` is `render_entries_to_person`.
  - `src/ui/file_download.ts`: "the user's browser setting" is "the person's browser setting".
  - `src/backup/restore_backup.ts`: "before the user is asked anything" is "before the person is asked anything".
  - `src/thinking_visuals/custom_style_dialog.ts`: "when the user commits, deletes, or dismisses" is "when the person commits, deletes, or dismisses".
  - `src/thinking_visuals/panels/world_panels.ts`: "persisted to the current user per world" is "persisted per world".
  - `src/styles/thinking_visual_shelf.css`: "the user band" is "the custom style band".
  - `src/thinking_visuals/visuals/blank_screen.ts`: "never user settings" is "never preferences".
  - `src/anthropic/anthropic_models.ts`: "never user-selectable" is "never selectable", and each paragraph of that comment is one line.
  - `src/thinking_visuals/visuals/fractal_clouds.ts`: "only the displacement scale is user-tunable" is "only the displacement scale is tunable, in the Clouds panel".
  - `src/anthropic/anthropic_client_seam.ts`: "where the user verifies sessions" is "where sessions are verified".
  - `src/dev/thinking_visuals_gallery.ts`: "exactly where the user last put it" is "exactly as it was last set".
  - `src/storage_failure_notice.ts`: "when persisted user data cannot be read" is "when stored data cannot be read".
- The message role `user` stays in comments as well, for example "the user's message" in `src/storage/conversation_store.ts`. The files under `src/dev/lab/` are not edited.
- The documentation says "the person" in `documentation/prose/` as well.
- After this step, the dev storage on localhost is cleared with `tabula_rasa`, because it holds `otis_dio_users` and `otis_dio_current_user_id` and no onboarding completion flag.

### Test reconciliation

State: `open`. Plan: `Tasks/test_reconciliation.md`.

Restores green and re-asserts the intended behaviour of every step of this milestone. Documented in `documentation/platform/data_and_storage.md`, The storage seam.

- Experimental: the step runs a sequence fitted to it, set out in the items below, and the run shows whether that shape holds.
- The step starts from a `tests/` folder the earlier steps left broken on purpose: `tsc` reports errors only in files under `tests/`, and the full suite fails, among them every test file that imports a deleted module such as `src/storage/user_store.ts`. The test-writers of "The database without users" and "Onboarding without users" kept the files they wrote clean and left every other broken test file to this step. "The storage prefix" and "One entry per stored value" left no tests: no test names `storage_prefix`, `tabula_rasa`, `read_theme`, `apply_theme`, `read_language`, or `read_folded_categories`.
- Before the step, four test files pass without asserting what they state: the fallback tests in `tests/storage/technical_config_storage.test.ts` and the halt test in `tests/diagnostics/log_export_overlay.test.ts` seed `thinking_machines.` keys that no code reads, `tests/storage/seam_boundary.test.ts` guards `open_thinking_machines_database`, which no file contains, and the sample data of `tests/backup/backup_archive.test.ts` carries the working title and `user_id`.
- No file under `src/` changes. A test that fails against the code is a finding for the main model.
- The sequence: Discussion, Plan, Review, and Judging as in the standard sequence; no implementers; then the triage, the main model's judging of the triage, the area writers, and Verification, Documentation, and Close as in the standard sequence.
- The plan's Asserted behaviours are one list for the whole milestone, in the final state of the code. The planner builds it from the code and from the Asserted behaviours of the four plans, each item in its final form, together with the items those plans name as not asserted and the two items this step owns: the seam boundary check fails on `open_personal_data_database` outside the seam and its allowlist, and the working title leaves `tests/`.
- The plan's Implementation steps are the areas of the area writers, in this order: storage names and the seam; stored values; Backup and restore; the database without users; onboarding, routes, and pages.
- The triage is one Sonnet agent. It reads `tests/` against the plan's Asserted behaviours and assigns every test file the step touches to exactly one area, with one action: keep, edit in place, delete and write from scratch, or delete. Edit in place is for the clear cases only.
- A test in doubt is deleted and written from scratch (`prompts/Workflows_and_reviews.md`, Test-writer — Sonnet). The main model deletes the files the triage marks for deletion before the area writers start.
- The area writers are five Sonnet test-writers, one per area, one after another and never concurrently. Each writes only the files of its area.
- An asserted behaviour whose property holds for any data is kept, with neutral data. An asserted behaviour that exists only for a stored shape nothing writes any more is deleted. No test writes `otis_dio_users`, `otis_dio_current_user_id`, a `user_id` field, or a key or database name that carries the working title into storage as test data, because no code reads them. For example, the deletion of the readability check at boot is asserted with a malformed `otis_dio_folded_categories`, which only Home reads.
- The absence checks of "The storage prefix" and "Onboarding without users" are deleted: a test for the working title would contain the working title, and this step changes no file under `src/`. At Verification, the main model searches `tests/` once for the working title and for the identifiers of the removed user.
- The calls of `window.sessionStorage.clear()` in `tests/` are deleted, because no code uses sessionStorage.
