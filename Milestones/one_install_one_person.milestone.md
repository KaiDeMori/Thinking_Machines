# One install, one person

One install of Otis 2 belongs to one person: there are no users, no username, and no Users page, and onboarding runs once per install. In the code, every storage key and database name carries the storage prefix `otis_dio_`, every value in localStorage has its own entry, no stored record, key, or identifier refers to a user, and the working title appears in no file of the repository.

## Terminology

- Personal data database, `otis_dio_personal_data` — the IndexedDB database that holds every object store of the person's data; it replaces the database `thinking_machines`.
- Log database, `otis_dio_log` — the IndexedDB database of the diagnostics log; it replaces `thinking_machines_log`.
- Onboarding completion flag, `otis_dio_onboarding_completion_flag` — the localStorage string entry that holds `"true"` once onboarding is complete.
- Preference — one of the ten values the person chooses: `language`, `theme`, `visual_representation`, `reading_font`, `code_font`, `font_size`, `expert_world_ids`, `blank_screen_color`, `wide_column`, and `prompt_box_maximized`; `watch_time_by_world`, which the app accumulates, is none.
- Trace — a localStorage key the Backup takes, or a record in any object store of the personal data database.
- Working title — the name "Thinking Machines", in any spelling and letter case: `thinking_machines`, `Thinking_Machines`, `Thinking Machines`, `thinking-machines`, `ThinkingMachines`.

## Facts

### Storage names

- The restore selects the validator of a JSON entry by exact key, through `JSON_entry_validators` (the user roster and the usage records), and by key prefix, through `JSON_entry_validator_for` (the session state and the unsent prompts) (`src/backup/archive_validation.ts`).
- `create_object_stores` runs only when the database does not exist; `open_personal_data_database` refuses every other stored version (`src/storage/indexed_db.ts`). `database_version` is 1.

### Stored values

- `Stored_user` holds `user_id`, `username`, and eleven fields: `language`, `theme`, `visual_representation`, `reading_font`, `code_font`, `font_size`, `expert_world_ids`, `watch_time_by_world`, `blank_screen_color`, `wide_column`, `prompt_box_maximized`. The roster of all user records is one JSON entry under `users_storage_key`, validated by `validate_stored_user_roster` (`src/storage/user_store.ts`).
- Every write of a user field changes exactly one field (every caller of `update_current_user`, `update_effective_current_user`, and `update_onboarding_user`).
- `read_effective_current_user` returns the onboarding user, else the current user. Every read of one of the eleven fields goes through it or through `read_current_user` (`src/storage/user_store.ts`).
- The session state is one JSON entry per user, `session_state_key_prefix` followed by the `user_id`, of type `Stored_session_state` with the optional fields `active_conversation_id`, `onboarding_resume_step`, and `folded_category_ids`. Every write changes one field (`src/storage/session_state_store.ts`).
- The unsent prompts are one JSON entry per user, `unsent_prompts_key_prefix` followed by the `user_id`: a map from `conversation_id` to text (`Stored_unsent_prompts`). `read_unsent_prompt`, `save_unsent_prompt`, and `remove_unsent_prompt` each concern one conversation (`src/storage/unsent_prompt_store.ts`).
- `delete_session_state` and `delete_unsent_prompts` have one caller, `delete_user` (`src/storage/user_deletion.ts`).
- `src/main.ts` reads the user roster before anything else, through `assert_user_records_readable`.
- `folded_category_ids` is first read when Home renders (`render_home`, `src/pages/home_page.ts`). `watch_time_by_world` is read before Conversation start shows its buttons (`earned_intents_to_show`, `src/otis/dynamic_intents.ts`). `expert_world_ids` is read when a thinking visual's panels open (`create_world_panels`, `src/thinking_visuals/panels/world_panels.ts`).
- Each read in `src/storage/technical_config_storage.ts` answers the default for a stored string it does not recognise, never writes the default back, and logs nothing.
- `read_string_entry`, `write_string_entry`, and `remove_entry` take `area: Browser_storage_area`, which is `"local_storage" | "session_storage"` and is resolved by `select_storage_area` (`src/storage/seam/local_storage_seam.ts`). Only the three calls for `onboarding_user_id` pass `"session_storage"` (`src/storage/user_store.ts`).

### The database

- `create_object_stores` gives `conversations`, `conversation_categories`, and `custom_styles` a `by_user` index on `user_id`. `notebooks` and `person_information` have the key path `user_id`, and `meetings` has the key path `["user_id", "meeting_kind"]` (`src/storage/indexed_db.ts`).
- `Stored_conversation`, `Stored_conversation_category`, `Stored_custom_style`, `Stored_notebook`, `Stored_person_information`, and `Stored_meeting` carry `user_id`, and their validators check it.
- The functions of these stores take a user id, and their callers pass the current user's id down: the turn write set (`src/otis/turn_write_set.ts`), the turn commits, the conversation-history tools and snapshot, the notebook and person-information tools, the custom styles, the unwrapped-meeting discard, the meet-Otis step, the user context (`src/otis/otis_user_context.ts`), the earned intents, the Home page, and the dev console helpers under `src/dev/`.
- `delete_user_database_records` finds one user's rows through the `by_user` indexes and the `user_id` keys, and deletes them in one transaction (`src/storage/user_database_deletion.ts`).
- `resolve_custom_style_user_id` returns the current user's id, or the stand-in `gallery_user_id` for the dev gallery (`src/thinking_visuals/custom_style_user.ts`).
- Booting an install that holds nothing creates the database: `src/main.ts` calls `load_custom_styles_for_current_user`, which reads `custom_styles` through the storage seam.

### Users and onboarding

- The onboarding steps are `language`, `appearance`, `name`, `visual_representation`, `welcome`, and `meet_otis` (`Onboarding_step`, `src/app_router.ts`).
- The language step creates a user record without a username and holds its id per tab in `onboarding_user_id` (`begin_or_resume_onboarding_user`). The name step sets the username and makes the record current (`promote_onboarding_user_to_current`). `src/main.ts` removes `onboarding_user_id` on every boot (`clear_onboarding_user_id`).
- `render_onboarding_step` saves the resume step for every step except `language`, `appearance`, and `name` (`src/pages/onboarding/onboarding.ts`). `continue_to_next_step` in the meet-Otis step clears it (`src/pages/onboarding/meet_otis_step.ts`).
- `determine_initial_route` routes to Technical configuration when no API key is stored, to onboarding at `language` when no current user exists, then to a saved resume step among `visual_representation`, `welcome`, and `meet_otis`, then to the active conversation, and otherwise to Home (`src/initial_route.ts`).
- `current_user_past_onboarding` decides whether the Home and Configuration fixed actions appear on the Technical configuration page: a current user exists and no resume step is saved (`src/ui/fixed_actions.ts`).
- `render_technical_config_page` offers the restore while `read_current_user()` returns `null` (`src/pages/technical_config_page.ts`).
- The meet-Otis step shows `Continue` only when the meeting is wrapped (`continue_button.hidden = !wrapped`). Without a current user it shows only the heading, the scene, and `Continue` (`initialize_meet_otis_step`).
- Seven guards act on the absence of a current user: `render_home` navigates to onboarding at `language`; `render_conversation_start` and `render_user_appearance_page` navigate to Home; `run_conversation_turn` returns `could_not_complete` with "No current user for this turn."; `build_user_context_for_current_user` returns an empty context; `has_any_conversation` returns `false`; `read_listener_taste` returns `""`.
- Home is reached through the initial route, the meet-Otis `Continue`, the Home fixed action, the guards above, the Users page, and the Conversation page when no active conversation exists (`initialize_conversation_page`, `src/pages/conversation_page.ts`).
- The Users page (`src/pages/users_page.ts`, `src/styles/users.css`) lists the users with a username, switches the current user, creates a user through onboarding, and deletes a user. The route `users` and the Configuration page's entry (`render_config_hub_page`) lead to it.
- `delete_user` deletes the user's database rows, session state, unsent prompts, and roster record, and then makes the first remaining user current or removes `current_user_id` (`src/storage/user_deletion.ts`).
- The name step is `render_name_step` (`src/pages/onboarding/name_step.ts`). The Appearance page carries the username field (`build_username_control`, `render_user_appearance_page`).
- `create_user` has no caller in `src/`.
- The UI string groups `users` and `create_user`, the key `appearance.name_heading`, and the key `config_hub.users` exist in `src/localisation/UI_strings_contract.ts` and in the English, German, and Spanish catalogs.
- `backup_restore.backup_explanation` ("every user with their conversations, …") and `backup_restore.confirm_overwrite` ("every user, conversation, …") name users, in all three catalogs.
- The alt text of the meet-Otis scene is "Otis sits beside the user, taking in who they are as their conversation begins." (`initialize_meet_otis_step`).
- The description of `read_otis_manual_tool` calls the manual "the end-user manual" (`src/otis/otis_manual_tool.ts`).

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
- No function of a store takes a user id, and no caller passes one.

### Onboarding

- The onboarding completion flag answers whether onboarding is complete. Any value other than `"true"` reads as not set. Meet Otis's `Continue` sets it. `determine_initial_route` reads it, and so do the Home and Configuration fixed actions on the Technical configuration page.
- Accepted: a lost flag runs onboarding again. Meet Otis finds its wrapped meeting and shows `Continue`, so nothing is discarded.
- Every onboarding step from `appearance` on saves its resume step, because nothing is held per tab. While the flag is not set, `determine_initial_route` routes to the saved resume step, else to `language`.
- The onboarding steps keep their order without `name`: `language`, `appearance`, `visual_representation`, `welcome`, `meet_otis`.
- The restore offer on the Technical configuration page appears while no trace is stored. The check looks for emptiness only and validates nothing, because the existence of a database says nothing: booting an install that holds nothing creates the personal data database.

### Users

- Deleted: the name step; the username field on the Appearance page; the Users page with its route `users`, its stylesheet, and its entry on the Configuration page; `src/storage/user_deletion.ts` and `src/storage/user_database_deletion.ts`; the roster with `Stored_user`; `current_user_id`; `onboarding_user_id`; the UI strings of the deleted pages and the deleted field in every catalog.
- The `session_storage` area of the storage seam is deleted with `onboarding_user_id`: `Browser_storage_area`, `select_storage_area`, and the `area` parameter of `read_string_entry`, `write_string_entry`, and `remove_entry`. The three functions use `window.localStorage` directly.
- Nothing replaces user deletion. Clearing the browser's site data erases the install.
- The seven guards that act on the absence of a current user are deleted with nothing in their place, because no page or function among them needs a person record, and no navigation during an unfinished onboarding reaches them.

### Names

- No identifier, comment, interface text, or documentation statement keeps a meaning of the removed user. An identifier built around a user is renamed after its effect or deleted with its code; for example, `apply_current_user_theme` is `apply_theme`. The message role `user` of the Anthropic API is the API's own word and outside this rule.
- The documentation says "the person" wherever it means the person using the app, `documentation/Otis_Manual.md` included. `documentation/misc/` is not edited.

## Open decisions

None.

## Out of scope

- `Otis_Recommendations.md` and its recommendation of OS user accounts: the Manual's statements about several users are deleted, and nothing takes their place.
- The order of pages at first startup: Technical configuration, preload, and onboarding keep their order; only the checks for a current user change.
- The whitelist of unvaulted values in `Tasks/Notes/data_vaulting_map.md`: the storage seam keeps its rule, and the preferences follow the rule of the string entries.
- The version numbers: `database_version`, `log_database_version`, and `backup_format_version` are unchanged.
- Persona prose under `otis/`: persona authoring runs beside the milestone and is not a step.

## Steps

### The storage prefix

State: `built`. Plan: `Tasks/the_storage_prefix.md`.

Every storage key and database name carries `otis_dio_`, and the working title is deleted from the repository. The step carries out the Decisions under "Storage names". Documented in `documentation/platform/data_and_storage.md`, localStorage and sessionStorage, IndexedDB, The storage seam, and What the backup holds.

- The sessionStorage key `onboarding_user_id` carries the prefix in this step; the step "Onboarding without users" deletes it.
- The keys that later steps restructure, the user roster, the session state, and the unsent prompts, receive only the prefix in this step.
- `package-lock.json` is regenerated with `npm install --package-lock-only` after the `name` in `package.json` has changed.
- The confirmation of `tabula_rasa` is "Delete every localStorage entry and every IndexedDB database whose name starts with otis_dio_? This cannot be undone."
- The documentation phase removes the working title from `documentation/` and from `Tasks/`, `documentation/Terminology.md` included.
- In `Tasks/Notes/update_and_migration.md`, the planned database `thinking_machines_OTIS_backups` is `otis_dio_backups`, because the storage prefix already names Otis.
- The seam boundary check (`tests/storage/seam_boundary.test.ts`) fails on the text `open_thinking_machines_database` outside the seam and its allowlist (`documentation/platform/data_and_storage.md`, The storage seam). After the rename, that text exists nowhere, and the check passes without guarding the opener. The plan's Asserted behaviours therefore state that the check fails on `open_personal_data_database` outside the seam and its allowlist, and Test reconciliation asserts it.
- After this step, the dev storage on localhost under the old names is cleared by hand once; `tabula_rasa` does not reach it.

### One entry per stored value

State: `planned`. Plan: `Tasks/one_entry_per_stored_value.md`.

The ten preferences, the watch time, the three values of the session state, and each unsent prompt live in their own localStorage entries. The step carries out the Decisions under "Stored values", except the deletion of the readability check at boot.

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

State: `open`. Plan: none.

`user_id` is deleted from every record, key, and index of the personal data database, and no store function takes a user id. The step carries out the Decisions under "The database".

- `src/storage/user_database_deletion.ts` is deleted in this step, because it finds its rows through the `by_user` indexes and the `user_id` keys; `delete_user` no longer calls it.
- `gallery_user_id` is deleted with `src/thinking_visuals/custom_style_user.ts`.
- The identifiers named after a user in this area are renamed in this step, for example `read_conversations_for_user` and `Otis_user_context`.
- `current_user_id` exists until the step "Onboarding without users"; no store function reads it.
- After this step, the dev database `otis_dio_personal_data` on localhost is cleared, because `create_object_stores` runs only on a database that does not exist. `tabula_rasa` clears it.

### Onboarding without users

State: `open`. Plan: none.

Onboarding runs once per install, ends with the onboarding completion flag, and knows no user; every part of the removed user is deleted. The step carries out the Decisions under "Onboarding", "Users", and "Names", and the deletion of the readability check at boot.

- In `backup_restore.backup_explanation` and `backup_restore.confirm_overwrite`, the words about users are deleted, in all three catalogs.
- The alt text of the meet-Otis scene says "the person" instead of "the user".
- "end-user" is deleted from the description of `read_otis_manual_tool`.
- Every remaining identifier of the removed user is renamed or deleted.

### Test reconciliation

State: `open`. Plan: none.

Restores green and re-asserts the intended behaviour of every step of this milestone.
