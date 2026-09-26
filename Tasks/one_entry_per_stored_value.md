# One entry per stored value

The specification is the step "One entry per stored value" in `Milestones/one_install_one_person.milestone.md`, read together with that file's chapters Terminology, Facts, Decisions, and Out of scope. The step carries out the Decisions under "Stored values", except the deletion of the readability check at boot. This plan describes the code before the change and names every change the step makes.

## Design

### Overview

After this step, the ten preferences, `watch_time_by_world`, the three values of the former session state, and each unsent prompt live in their own localStorage entries:

- `src/storage/preference_store.ts` owns `otis_dio_language`, `otis_dio_theme`, `otis_dio_visual_representation`, `otis_dio_reading_font`, `otis_dio_code_font`, `otis_dio_font_size`, `otis_dio_expert_world_ids`, `otis_dio_blank_screen_color`, `otis_dio_wide_column`, and `otis_dio_prompt_box_maximized`.
- `src/storage/watch_time_by_world_store.ts` owns `otis_dio_watch_time_by_world`.
- `src/storage/active_conversation_id_store.ts` owns `otis_dio_active_conversation_id`.
- `src/storage/onboarding_resume_step_store.ts` owns `otis_dio_onboarding_resume_step`.
- `src/storage/folded_categories_store.ts` owns `otis_dio_folded_categories`.
- `src/storage/unsent_prompt_store.ts` owns one string entry per conversation, `otis_dio_unsent_prompt_<conversation_id>`.

`src/storage/session_state_store.ts` is deleted. `Stored_user` keeps `user_id` and `username` only.

Every new entry is per install. No function of the new stores reads the current user, the onboarding user, or any user id.

Every call of `read_string_entry`, `write_string_entry`, and `remove_entry` in this step passes `area: "local_storage"`. The `area` parameter stays until the step "Onboarding without users" deletes it.

Every key is a plain string literal in a constant annotated with `Prefixed_storage_identifier`, following `src/storage/technical_config_storage.ts`. The unsent prompt key is built from its own literal key prefix and the conversation id, with the return type `Prefixed_storage_identifier`.

### The theme catalog

`src/storage/preference_store.ts` needs the theme ids, and `src/theme/theme_application.ts` will read the theme from `src/storage/preference_store.ts`. An import in both directions is an import cycle, and `preference_store.ts` evaluates `default_theme_id` at module load. The theme catalog therefore moves into its own module, following `src/fonts/font_catalog.ts` and `src/visual_representation/visual_representation_catalog.ts`:

- New file `src/theme/theme_catalog.ts` holds `theme_option_lines` with its doc comment, `Theme_id`, `theme_ids`, `default_theme_id`, `resolve_theme_id`, and `is_theme_id`, moved unchanged from `src/theme/theme_application.ts`. `default_theme_id` becomes exported.
- `src/theme/theme_application.ts` keeps only the apply function.

No module that `src/storage/preference_store.ts` imports imports `preference_store.ts` back: `src/theme/theme_catalog.ts`, `src/localisation/locale.ts`, `src/fonts/font_catalog.ts`, and `src/visual_representation/visual_representation_catalog.ts` import nothing, and `src/diagnostics/file_log.ts` imports at runtime only `src/dev/file_log_route.ts` and `src/diagnostics/browser_log_store.ts`; its third import, from `src/anthropic/anthropic_types.ts`, is type-only and erased.

### The resolvers

Each string or boolean preference has one resolver of the shape `(stored: string) => Value | undefined`. It answers the recognised value, or `undefined` when the build does not recognise the stored string. This is the shape `resolve_visual_representation` already has. The preference read, not the resolver, answers the default.

- `language` — `resolve_locale_id` (`src/localisation/locale.ts`) changes its signature to `resolve_locale_id(stored_language: string): Locale_id | undefined`. It keeps its normalisation: it trims and lowercases the stored string and answers the id of the matching entry of `locale_options`, else `undefined`. Default: `default_locale_id` (`"english"`).
- `theme` — `resolve_theme_id` (`src/theme/theme_catalog.ts`) changes its signature to `resolve_theme_id(stored_theme: string): Theme_id | undefined`. It answers `stored_theme` when `is_theme_id(stored_theme)`, else `undefined`. Default: `default_theme_id` (`"light"`).
- `visual_representation` — `resolve_visual_representation_id`, a private function in `src/storage/preference_store.ts`. It answers `no_visual_representation_id` for `"none"`, else `resolve_visual_representation(stored)?.id`, so a stored display label such as `"Soki"` resolves to `"soki"` as before. Default: `no_visual_representation_id` (`"none"`).
- `reading_font` — new `resolve_reading_font_id(stored: string): string | undefined` in `src/fonts/font_catalog.ts`: the `id` of the entry of `reading_font_options` whose `id` equals `stored`, else `undefined`. Default: `default_reading_font_id`.
- `code_font` — new `resolve_code_font_id(stored: string): string | undefined` in `src/fonts/font_catalog.ts`, over `code_font_options`. Default: `default_code_font_id`.
- `font_size` — new `resolve_size_id(stored: string): string | undefined` in `src/fonts/font_catalog.ts`, over `size_steps`. Default: `default_size_id`.
- `blank_screen_color` — `resolve_blank_screen_color`, a private function in `src/storage/preference_store.ts`. It answers `stored` when `stored` matches `^#[0-9a-f]{6}$`, the value format of the blank screen's `<input type="color">`, else `undefined`. Default: `default_blank_screen_color` (`"#000000"`), which moves from `src/thinking_visuals/visuals/blank_screen.ts` into `src/storage/preference_store.ts` as a private constant.
- `wide_column` and `prompt_box_maximized` — `resolve_boolean_preference`, a private function in `src/storage/preference_store.ts`. It answers `true` for `"true"`, `false` for `"false"`, else `undefined`. Default: `false`.

`resolve_reading_font_css`, `resolve_code_font_css`, `resolve_size_percent`, and `reading_font_category` are unchanged. They map an id to CSS values, a percentage, or a category, and receive the id the preference read answers.

### The preference store

`src/storage/preference_store.ts` holds, in this order:

- The key constants, not exported except `expert_world_ids_storage_key`: `language_storage_key` (`"otis_dio_language"`), `theme_storage_key` (`"otis_dio_theme"`), `visual_representation_storage_key` (`"otis_dio_visual_representation"`), `reading_font_storage_key` (`"otis_dio_reading_font"`), `code_font_storage_key` (`"otis_dio_code_font"`), `font_size_storage_key` (`"otis_dio_font_size"`), `blank_screen_color_storage_key` (`"otis_dio_blank_screen_color"`), `wide_column_storage_key` (`"otis_dio_wide_column"`), `prompt_box_maximized_storage_key` (`"otis_dio_prompt_box_maximized"`), and the exported `expert_world_ids_storage_key` (`"otis_dio_expert_world_ids"`).
- The private interface `String_preference<Value extends string | boolean>` with the fields `key: Prefixed_storage_identifier`, `resolve: (stored: string) => Value | undefined`, and `default_value: Value`.
- One private constant per string or boolean preference, built from its key constant, its resolver, and its default: `language_preference: String_preference<Locale_id>`, `theme_preference: String_preference<Theme_id>`, `visual_representation_preference: String_preference<string>`, `reading_font_preference: String_preference<string>`, `code_font_preference: String_preference<string>`, `font_size_preference: String_preference<string>`, `blank_screen_color_preference: String_preference<string>`, `wide_column_preference: String_preference<boolean>`, and `prompt_box_maximized_preference: String_preference<boolean>`.
- The private set `unrecognised_preference_keys_logged = new Set<Prefixed_storage_identifier>()`.
- The private function `read_string_preference<Value extends string | boolean>(preference: String_preference<Value>): Value`.
- The private function `write_string_preference(key: Prefixed_storage_identifier, value: string | boolean): void`, which calls `write_string_entry({ area: "local_storage", key, value: String(value) })`.
- The exported reads and writes listed below.
- `validate_expert_world_ids`, `read_expert_world_ids`, and `write_expert_world_membership`.

`read_string_preference` works as follows:

1. It reads the stored string with `read_string_entry({ area: "local_storage", key: preference.key })`.
2. For `null`, the absent entry, it answers `preference.default_value` and logs nothing.
3. It calls `preference.resolve(stored)`. For a value other than `undefined`, it answers that value.
4. For `undefined`, it checks `unrecognised_preference_keys_logged`. When the key is not in the set, it adds the key and calls `log_unrecognised_preference({ key: preference.key, stored_value: stored, default_value: String(preference.default_value) })`. It then answers `preference.default_value`.

The read never writes. The stored string stays in the entry until the next write of that preference. The set lives as long as the module, which is one page load, so each entry logs at most once per page load, and a later unrecognised value of the same entry in the same page load logs nothing.

The exported reads and writes:

- `read_language(): Locale_id` and `write_language(language: string): void`.
- `read_theme(): Theme_id` and `write_theme(theme: string): void`.
- `read_visual_representation(): string` and `write_visual_representation(visual_representation: string): void`. The read answers a representation id or `"none"`.
- `read_reading_font(): string` and `write_reading_font(reading_font: string): void`.
- `read_code_font(): string` and `write_code_font(code_font: string): void`.
- `read_font_size(): string` and `write_font_size(font_size: string): void`.
- `read_blank_screen_color(): string` and `write_blank_screen_color(blank_screen_color: string): void`. Both move here from `src/thinking_visuals/visuals/blank_screen.ts`.
- `read_wide_column(): boolean` and `write_wide_column(wide_column: boolean): void`. The read moves here from `src/ui/column_width.ts`.
- `read_prompt_box_maximized(): boolean` and `write_prompt_box_maximized(prompt_box_maximized: boolean): void`.

Each read is `read_string_preference(<the preference constant>)`. Each write is `write_string_preference(<the key constant>, <the value>)`. The writes take `string` for the string preferences, because the choice rows hand their callbacks a `string`; a value the build does not recognise reads as the default.

`otis_dio_expert_world_ids` is a JSON entry and halts when malformed:

- `validate_expert_world_ids: Record_validator<string[]>` is exported. It builds the array with `expect_array(value, field_path_prefix === "" ? "record" : field_path_prefix)` and checks each element with ``expect_non_empty_string(entry, `${field_path_prefix}[${index}]`)``, the shape of `validate_stored_user_roster`.
- `read_expert_world_ids(): string[]` answers `read_JSON_entry({ key: expert_world_ids_storage_key, validate: validate_expert_world_ids }) ?? []`.
- `write_expert_world_membership(world_id: string, is_member: boolean): void` reads the current ids with `read_expert_world_ids()`, so a malformed entry halts before any write. It returns without a write when `current.includes(world_id) === is_member`. Otherwise it computes `next`: `[...current, world_id]` when `is_member`, else `current.filter((id) => id !== world_id)`. An empty `next` removes the entry with `remove_entry({ area: "local_storage", key: expert_world_ids_storage_key })`. A non-empty `next` is written with `write_JSON_entry({ key: expert_world_ids_storage_key, value: next, validate: validate_expert_world_ids })`.

### The log line

New exported function in `src/diagnostics/file_log.ts`, placed after `log_thinking_visual_notice`:

```ts
export function log_unrecognised_preference(parts: { key: string; stored_value: string; default_value: string }): void {
  append_log_entry(`preference · ${parts.key}`, [
    { title: "unrecognised stored value", body: parts.stored_value },
    { title: "read as", body: parts.default_value },
  ]);
}
```

`format_log_entry` writes a string body verbatim, and `abbreviate_log_body` passes a string through unchanged, so the entry quotes the stored value in full and without a length cap (`Tasks/Notes/data_vaulting_map.md`, Rules). Both transports are off under the test runner, as for every other logger.

### The watch time store

New file `src/storage/watch_time_by_world_store.ts`:

- `watch_time_by_world_storage_key: Prefixed_storage_identifier = "otis_dio_watch_time_by_world"`, exported.
- `validate_watch_time_by_world: Record_validator<Record<string, number>>`, exported. It builds the map with `Object.fromEntries` over `Object.entries(expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix))`, checking each value with `expect_number(milliseconds, join_field_path(field_path_prefix, world_id))`, the shape of the former `watch_time_by_world` field of `validate_stored_user`.
- `accumulate_watch_time`, moved unchanged from `src/storage/user_store.ts` with its doc comment.
- `read_watch_time_by_world(): Record<string, number>` answers `read_JSON_entry({ key: watch_time_by_world_storage_key, validate: validate_watch_time_by_world }) ?? {}`.
- `add_watch_time(world_id: string, milliseconds: number): void` reads the current totals, computes `next = accumulate_watch_time(current, world_id, milliseconds)`, and, when `next !== current`, writes `next` with `write_JSON_entry({ key: watch_time_by_world_storage_key, value: next, validate: validate_watch_time_by_world })`. A non-positive duration writes nothing, also on an absent entry.

### The three former session-state values

New file `src/storage/active_conversation_id_store.ts`:

- The private `active_conversation_id_storage_key: Prefixed_storage_identifier = "otis_dio_active_conversation_id"`.
- `read_active_conversation_id(): string | null` answers `read_string_entry({ area: "local_storage", key: active_conversation_id_storage_key })`.
- `set_active_conversation_id(conversation_id: string): void` writes the id with `write_string_entry`.
- `clear_active_conversation_id(): void` removes the entry with `remove_entry`.

New file `src/storage/onboarding_resume_step_store.ts`:

- The private `onboarding_resume_step_storage_key: Prefixed_storage_identifier = "otis_dio_onboarding_resume_step"`.
- `read_onboarding_resume_step(): string | null`, `save_onboarding_resume_step(step: string): void`, and `clear_onboarding_resume_step(): void`, built like the three functions above.

New file `src/storage/folded_categories_store.ts`:

- `folded_categories_storage_key: Prefixed_storage_identifier = "otis_dio_folded_categories"`, exported.
- `validate_folded_categories: Record_validator<string[]>`, exported, built like `validate_expert_world_ids`.
- `read_folded_categories(): string[]` answers `read_JSON_entry({ key: folded_categories_storage_key, validate: validate_folded_categories }) ?? []`.
- `set_category_folded(category_id: string, folded: boolean): void` reads the current ids with `read_folded_categories()`. It returns without a write when `current.includes(category_id) === folded`. Otherwise `next` is `[...current, category_id]` when `folded`, else `current.filter((id) => id !== category_id)`. An empty `next` removes the entry; a non-empty `next` is written with `write_JSON_entry`.

`otis_dio_active_conversation_id` and `otis_dio_onboarding_resume_step` are string entries. Their reads answer the stored string as it is; `determine_initial_route` keeps its check against `resumable_onboarding_steps`, and `read_active_conversation` keeps its check for a truthy id. `otis_dio_folded_categories` is a JSON entry and halts when malformed.

### The unsent prompts

`src/storage/unsent_prompt_store.ts` is rewritten:

- The private `unsent_prompt_key_prefix: Prefixed_storage_identifier = "otis_dio_unsent_prompt_"`.
- The private `unsent_prompt_key(conversation_id: string): Prefixed_storage_identifier`, which returns `` `${unsent_prompt_key_prefix}${conversation_id}` ``.
- `read_unsent_prompt(conversation_id: string): string | null` answers `read_string_entry({ area: "local_storage", key: unsent_prompt_key(conversation_id) })`.
- `save_unsent_prompt(conversation_id: string, text: string): void` calls `remove_unsent_prompt(conversation_id)` when `text.trim() === ""`, else writes `text` with `write_string_entry`.
- `remove_unsent_prompt(conversation_id: string): void` removes the entry with `remove_entry`.

Deleted from the module: `unsent_prompts_key_prefix`, `Stored_unsent_prompts`, `unsent_prompts_key`, `validate_stored_unsent_prompts`, `update_unsent_prompts`, and `delete_unsent_prompts`. No function of the module takes a user id. The imports of `mutate_JSON_entry`, `read_JSON_entry`, `write_JSON_entry`, and of `src/storage/seam/record_validation.ts` go.

### The user store

In `src/storage/user_store.ts`:

- `Stored_user` holds `user_id: string` and `username: string` only.
- `validate_stored_user` builds the two fields only. A stored roster record that carries the former fields validates, and the validated record lacks them, as for every constructing validator.
- `append_new_user` creates `{ user_id: crypto.randomUUID(), username }`.
- Deleted: `read_effective_current_user`, `update_effective_current_user`, `read_expert_world_ids`, `write_expert_world_membership`, `accumulate_watch_time`, `read_watch_time_by_world`, `add_watch_time`, and the private `expect_string_or_null`. The imports that lose their last use go: `expect_boolean`, `expect_number`, and `expectation_allowing_null`.
- Unchanged: `users_storage_key`, `validate_stored_user_roster`, `read_all_users`, `assert_user_records_readable`, `read_named_users`, `read_current_user_id`, `read_current_user`, `set_current_user`, `create_user`, `update_current_user`, `read_onboarding_user_id`, `clear_onboarding_user_id`, `read_onboarding_user`, `create_onboarding_user`, `begin_or_resume_onboarding_user`, `update_onboarding_user`, `promote_onboarding_user_to_current`, `remove_users`, `delete_user_record`, `clear_current_user_id`, and `update_user_by_id`. After this step, `update_current_user` and `update_onboarding_user` change only `username`.

### Deletions

- `src/storage/session_state_store.ts`, whole: `session_state_key_prefix`, `Stored_session_state`, `session_state_key`, `validate_stored_session_state`, `read_session_state`, `update_current_session_state`, `delete_session_state`, `read_active_conversation_pointer`, `set_active_conversation_pointer`, `clear_active_conversation_pointer`, `read_onboarding_resume_step`, `save_onboarding_resume_step`, `clear_onboarding_resume_step`, `read_folded_category_ids`, and `set_category_folded`. The last five have their successors in the new stores.
- `delete_session_state` and `delete_unsent_prompts`; `delete_user` (`src/storage/user_deletion.ts`) no longer calls them.
- `read_effective_current_user` and `update_effective_current_user` (`src/storage/user_store.ts`).
- `JSON_entry_validator_for` (`src/backup/archive_validation.ts`).
- `read_blank_screen_color`, `write_blank_screen_color`, and `default_blank_screen_color` in `src/thinking_visuals/visuals/blank_screen.ts`, which move to `src/storage/preference_store.ts`.
- `read_wide_column` in `src/ui/column_width.ts`, which moves to `src/storage/preference_store.ts`.

### Renames

- `apply_current_user_theme` to `apply_theme` (`src/theme/theme_application.ts`).
- `apply_current_user_font` to `apply_font` (`src/fonts/font_application.ts`).
- `apply_current_user_document_language` to `apply_document_language` (`src/localisation/document_language.ts`).
- `read_active_conversation_pointer`, `set_active_conversation_pointer`, and `clear_active_conversation_pointer` to `read_active_conversation_id`, `set_active_conversation_id`, and `clear_active_conversation_id`.
- `read_folded_category_ids` to `read_folded_categories`. The local variable `folded_category_ids` in `render_home` keeps its name, because it holds category ids.

### The call sites

The apply functions:

- `apply_theme` sets `document.documentElement.dataset.theme = read_theme()`.
- `apply_font` sets `--font-body` to `resolve_reading_font_css(read_reading_font())`, `--font-mono` to `resolve_code_font_css(read_code_font())`, and `root.style.fontSize` to `` `${resolve_size_percent(read_font_size())}%` ``.
- `apply_document_language` keeps its body under the new name.
- `create_navigate` (`src/app_router.ts`) calls `apply_theme`, `apply_font`, and `apply_document_language`.

The language:

- `active_locale_id` (`src/localisation/current_UI_strings.ts`) answers `read_language()`. The import of `resolve_locale_id` goes.
- `build_user_context_for_current_user` (`src/otis/otis_user_context.ts`) computes `language_hint_for_locale(read_language())`. Its guard on `read_current_user()` and its reads of the notebook and the person information by `current_user.user_id` are unchanged.
- `request_proposal_for` (`src/conversation_history/sort_conversation_flow.ts`) computes `language_hint_for_locale(read_language())`. The imports of `resolve_locale_id` and `read_current_user` go.
- `render_language_step` (`src/pages/onboarding/language_step.ts`) calls `begin_or_resume_onboarding_user()` and then `write_language(language)`.

The Appearance page and the appearance controls:

- `render_user_appearance_page` (`src/pages/user_appearance_page.ts`) marks the language with `read_language()` and writes it with `write_language(language)` before `apply_document_language()`. It marks the visual representation with `read_visual_representation()` and writes it with `write_visual_representation(visual_representation)`. Its guard on `read_current_user()` and its username field with `update_current_user({ username })` are unchanged. The imports of `resolve_locale_id`, `resolve_visual_representation`, and `no_visual_representation_id` go.
- `build_appearance_controls` (`src/pages/appearance_controls.ts`) calls `apply_theme()` and `apply_font()` in `apply_live`. The theme row takes `theme_option_lines` from `src/theme/theme_catalog.ts`, marks `read_theme()`, and writes with `write_theme(id)`. The size row marks `read_font_size()` and writes with `write_font_size(id)`.
- `build_reading_font_control` sets `stored_reading_font` to `read_reading_font()` and writes with `write_reading_font(id)`.
- `build_code_font_control` sets `selected` to `read_code_font()` and writes with `write_code_font(id)`.
- The imports of `default_code_font_id`, `default_reading_font_id`, `default_size_id`, `resolve_theme_id`, `read_effective_current_user`, and `update_effective_current_user` go from `src/pages/appearance_controls.ts`.

The visual representation:

- `render_visual_representation_step` (`src/pages/onboarding/visual_representation_step.ts`) writes with `write_visual_representation(visual_representation)`.
- `build_visual_representation_scene_image` (`src/visual_representation/visual_representation_scene_image.ts`) computes `resolve_visual_representation(read_visual_representation())`. For `"none"` that is `undefined`, and the function answers `null` as before. The import of `read_current_user` goes.

The blank screen, the column width, the prompt box size, and the expert worlds:

- `create_blank_screen` and `build_color_control` (`src/thinking_visuals/visuals/blank_screen.ts`) import `read_blank_screen_color` and `write_blank_screen_color` from `src/storage/preference_store.ts`. The import of `src/storage/user_store.ts` goes.
- `src/thinking_visuals/thinking_visual_shelf.ts`, whose `shipped_buttons_for_world` reads the colour in its `case blank_screen_world_id:` branch, imports `read_blank_screen_color` from `src/storage/preference_store.ts`, and keeps `blank_screen_swatch_image_url` and `blank_screen_world_id` from `./visuals/blank_screen`.
- `src/ui/column_width.ts` imports `read_wide_column` and `write_wide_column` from `src/storage/preference_store.ts`. `toggle_wide_column` computes `next = !read_wide_column()` and calls `write_wide_column(next)`. The imports of `read_current_user` and `update_current_user` go.
- `src/ui/fixed_actions.ts` imports `read_wide_column` from `src/storage/preference_store.ts` and keeps `column_width_applies_to` and `toggle_wide_column` from `./column_width`.
- `create_prompt_box` (`src/pages/prompt_box.ts`) initialises `maximized` with `read_prompt_box_maximized()`, and `set_maximized` writes with `write_prompt_box_maximized(next_maximized)`.
- `create_world_panels` (`src/thinking_visuals/panels/world_panels.ts`) imports `read_expert_world_ids` and `write_expert_world_membership` from `src/storage/preference_store.ts`.

The watch time:

- The `on_visual_watched` callback in `initialize_conversation_page` (`src/pages/conversation_page.ts`) imports `add_watch_time` from `src/storage/watch_time_by_world_store.ts`.
- The clouds entry of `dynamic_intents` (`src/otis/dynamic_intents.ts`) imports `read_watch_time_by_world` from `src/storage/watch_time_by_world_store.ts`. `has_any_conversation` keeps `read_current_user_id` from `src/storage/user_store.ts`.

The active conversation's id, the onboarding resume step, and the folded categories:

- `determine_initial_route` (`src/initial_route.ts`) calls `read_onboarding_resume_step` from `src/storage/onboarding_resume_step_store.ts` and `read_active_conversation_id` from `src/storage/active_conversation_id_store.ts`. Its check `read_current_user() === null` is unchanged.
- `current_user_past_onboarding` (`src/ui/fixed_actions.ts`) calls `read_onboarding_resume_step` from the new store. The Home action of `home_action_for` for `conversation_start` and `conversation` calls `clear_active_conversation_id()`.
- `render_home` (`src/pages/home_page.ts`) reads `folded_category_ids` with `read_folded_categories()`. `build_category_group` calls `set_category_folded` from `src/storage/folded_categories_store.ts`. `build_shelf_row` calls `set_active_conversation_id(conversation.conversation_id)`.
- `persist_if_needed` in `begin_new_conversation_session` (`src/pages/conversation_session.ts`) calls `set_active_conversation_id(conversation_id)`.
- `read_active_conversation` (`src/storage/conversation_store.ts`) calls `read_active_conversation_id()`.
- `render_onboarding_step` (`src/pages/onboarding/onboarding.ts`) calls `save_onboarding_resume_step` from the new store, for the same steps as before.
- `continue_to_next_step` in `initialize_meet_otis_step` (`src/pages/onboarding/meet_otis_step.ts`) calls `clear_onboarding_resume_step` from the new store. The guard on `read_current_user()` is unchanged.

The unsent prompts:

- `create_prompt_box` (`src/pages/prompt_box.ts`): the constant `user_id` captured at construction and its comment are deleted. The restore reads `read_unsent_prompt(initial_session.get_conversation_id())` whenever `initial_session` exists. The `input` listener returns early only for `!session`, and its pending save is `save_unsent_prompt(conversation_id, prompt_input.value)`. `handle_send` saves with `save_unsent_prompt(conversation_id, prompt_input.value)`. In `handle_send`, the line `if (!user_id) return;` after the session check becomes the two lines `const user_id = read_current_user_id();` and `if (!user_id) return;`, and `user_id` is passed to `start_conversation_turn` as before. The import of `read_current_user` and `update_current_user` is replaced by `read_current_user_id`.
- `run_conversation_turn` (`src/otis/conversation_turn.ts`) calls `remove_unsent_prompt(parts.conversation_id)` after `commit_conversation_turn`. `parts.user_id` stays for the tool bundles, and the guard on `read_current_user()` stays.
- `delete_conversation` (`src/storage/conversation_store.ts`): `deleted_conversation_user_id: string | undefined` is replaced by `let conversation_deleted = false;`, set to `true` inside `receive_record` where the record exists. After the transaction, `if (conversation_deleted) remove_unsent_prompt(conversation_id);`. The database does not need the user id here: it served only the unsent prompt.

The Backup and the restore:

- `JSON_entry_validators` (`src/backup/archive_validation.ts`) holds five exact keys: `[users_storage_key, validate_stored_user_roster]`, `[usage_records_storage_key, validate_usage_record_ledger]`, `[expert_world_ids_storage_key, validate_expert_world_ids]`, `[watch_time_by_world_storage_key, validate_watch_time_by_world]`, and `[folded_categories_storage_key, validate_folded_categories]`.
- `JSON_entry_validator_for` is deleted. `assert_archived_entries_valid` looks the validator up with `JSON_entry_validators.get(key)`.
- The imports of `session_state_key_prefix`, `validate_stored_session_state`, `unsent_prompts_key_prefix`, and `validate_stored_unsent_prompts` go.
- The unsent prompt entries, the preference string entries, `otis_dio_active_conversation_id`, and `otis_dio_onboarding_resume_step` pass the restore unvalidated, as every string entry does. An archive written before this step carries `otis_dio_session_state.<user_id>` and `otis_dio_unsent_prompts.<user_id>`; both pass unvalidated and nothing reads them.
- `src/backup/persisted_state_transfer.ts` is unchanged: the Backup enumerates every `otis_dio_` key at runtime and takes the new entries without naming them.

`delete_user` (`src/storage/user_deletion.ts`) calls `delete_user_database_records`, then the current-user handling, as before. The imports of `delete_session_state` and `delete_unsent_prompts` go.

### The log export overlay

`open_log_export_overlay` (`src/diagnostics/log_export_overlay.ts`) keeps reading the language from the document root with `UI_strings_for_locale(locale_id_for_document_language())`, and `locale_id_for_document_language` (`src/localisation/document_language.ts`) keeps its body. The document root needs no storage read, so the export opens in every state of the stored data. Only the reasons their comments give change, because the language is no longer part of a user record: the comment above `const text` and the doc comment of `locale_id_for_document_language`, as in Comment texts.

### Comment texts

Every comment the code receives, verbatim. Comments not listed stay as they are.

`src/storage/preference_store.ts`, above the key constants:

```ts
// Each preference is its own entry, so a single entry is readable and editable in the devtools on its own, and one read returns exactly the value it needs.
```

`src/storage/preference_store.ts`, above `read_string_preference`:

```ts
// Answers the recognised value or the default, and never writes the default back. An absent entry is the state of a fresh install and logs nothing; a present entry the build does not recognise logs once per page load, because the reads run on every navigation and the browser log keeps only its most recent entries.
```

`src/storage/preference_store.ts`, above `resolve_blank_screen_color`:

```ts
// The value format of the blank screen's <input type="color">: a lowercase hex colour of six digits.
```

`src/storage/preference_store.ts`, above `resolve_visual_representation_id`:

```ts
// "none" is a choice of its own, so it is recognised beside the representations' ids.
```

`src/storage/preference_store.ts`, above `write_expert_world_membership`:

```ts
// Every world opens in friendly mode by default, so only the expert worlds are stored and the entry goes with the last of them.
```

`src/storage/watch_time_by_world_store.ts`, above `accumulate_watch_time`: the existing doc comment, moved unchanged.

`src/storage/active_conversation_id_store.ts`, above the key constant:

```ts
// localStorage, not IndexedDB: the router reads the active conversation's id at boot, before any async work runs, so the read must be synchronous.
```

`src/storage/onboarding_resume_step_store.ts`, above the key constant:

```ts
// localStorage, not IndexedDB: the router reads the onboarding resume step at boot, before any async work runs, so the read must be synchronous.
```

`src/storage/folded_categories_store.ts`, above `set_category_folded`:

```ts
// Categories are open by default, so only the folded ones are stored and the entry goes with the last of them.
```

`src/storage/unsent_prompt_store.ts`, above `unsent_prompt_key_prefix`, replacing the three former comments of the module:

```ts
// localStorage, not IndexedDB, and synchronous: the save on `pagehide` has to complete before the page is gone, and a conversation record carries every transcript and must not be rewritten on every keystroke.
// One string entry per conversation, because every operation concerns one conversation, and a string entry cannot fail to parse.
```

`src/storage/conversation_store.ts`, in `delete_conversation`, replacing the comment above the former `deleted_conversation_user_id`:

```ts
// Set inside the transaction, where the record is still there to read; the unsent prompt is removed only after the transaction has resolved, and only when a record existed to delete.
```

`src/pages/prompt_box.ts`, replacing the comment above `maximized`:

```ts
// Stored, so the box comes back the size the person left it, on both pages that compose it.
```

`src/diagnostics/log_export_overlay.ts`, replacing the comment above `const text`:

```ts
// The language comes from the document root, which every navigation sets, so the export opens without reading storage, also after a storage halt.
```

`src/localisation/document_language.ts`, replacing the doc comment of `locale_id_for_document_language`:

```ts
/** Reads the language back from the document root, for a caller that has to work without reading storage; a tag that names no offered locale resolves to the default. */
```

`src/storage_failure_notice.ts`, the second line of the doc comment of `render_storage_failure_notice`:

```ts
 * Written in English regardless of the selected language, because error text is never translated.
```

`src/database_upgrade_notice.ts`, the second line of the doc comment of `render_database_upgrade_notice`:

```ts
 * Written in English regardless of the selected language, for the same reason the unreadable-data notice is: error text is never translated.
```

`src/ui/column_width.ts`, the doc comment above `column_width_applies_to`: the words "a per-user preference" become "a preference". Nothing else in it changes.

`src/styles/app.css`, the comment above `:root[data-wide-column]`: the words "a per-user preference" become "a preference". Nothing else in it changes.

`src/backup/archive_validation.ts`, above `if (validate === undefined) continue;` in `assert_archived_entries_valid`, taking the place of the comment above the deleted `JSON_entry_validator_for`:

```ts
// An entry with no validator is left alone: the string entries fall back on read by design, and the Backup enumerates storage at runtime, so an archive legitimately carries entries this module has never heard of.
```

### The in-between state

Until the step "Onboarding without users", the roster, `current_user_id`, the Users page, and a second onboarding exist beside the per-install entries. No design handles that state. Its effects, accepted for the time between the two steps:

- A second onboarding writes the same preference entries, so its choices replace the ones in use.
- Switching the current user on the Users page keeps every per-install entry, the active conversation's id included.
- Deleting a user leaves every per-install entry in place, the unsent prompts of that user's conversations included.

### What does not change

- `src/storage/technical_config_storage.ts` keeps its reads, which log nothing.
- The storage seam, `src/storage/seam/`, is unchanged; the `area` parameter and `select_storage_area` stay.
- `src/storage/storage_prefix.ts`, the storage names of the step "The storage prefix", and `Prefixed_storage_identifier` stay.
- The roster `otis_dio_users` with `user_id` and `username`, `validate_stored_user_roster`, `otis_dio_current_user_id`, `otis_dio_onboarding_user_id`, `assert_user_records_readable` and its call in `src/main.ts` with its comment, `read_current_user`, `read_current_user_id`, `begin_or_resume_onboarding_user`, `promote_onboarding_user_to_current`, the name step, the Users page, the username field, and the seven guards.
- `render_user_appearance_page` keeps its name.
- The personal data database: every record, key, and index keeps `user_id`; every store function keeps its user id parameter; `start_conversation_turn` and `run_conversation_turn` keep `parts.user_id`.
- `resolve_visual_representation`, `resolve_reading_font_css`, `resolve_code_font_css`, `resolve_size_percent`, `reading_font_category`, `locale_options`, `default_locale_id`, `language_tag_for_locale`, `UI_strings_for_locale`, and `no_visual_representation_id`.
- `locale_id_for_document_language` and the language read of `open_log_export_overlay`; only their comments change.
- The Backup's enumeration, its left-out keys, and `tabula_rasa`.
- `database_version`, `log_database_version`, and `backup_format_version`.
- No value is migrated. The former fields of a stored roster record, `otis_dio_session_state.<user_id>`, and `otis_dio_unsent_prompts.<user_id>` are not read. `validate_stored_user` drops the former fields from the validated record, so the next write of the roster removes them. The two former entries stay in localStorage until `tabula_rasa` or a restore replaces them.

## Implementation steps

The gate of every step: `tsc` reports no errors in any file under `src/`. Errors in files under `tests/` are listed in the step's hand-over, not fixed. No step changes a file under `tests/` or `documentation/`.

1. The theme catalog.
   - Create `src/theme/theme_catalog.ts` with `theme_option_lines` and its doc comment, `Theme_id`, `theme_ids`, `default_theme_id` (now exported), `resolve_theme_id`, and `is_theme_id`, moved unchanged from `src/theme/theme_application.ts`.
   - `src/theme/theme_application.ts`: remove the moved declarations; import `resolve_theme_id` from `./theme_catalog`. `apply_current_user_theme` keeps its name and body in this step.
   - `src/pages/appearance_controls.ts`: import `resolve_theme_id` and `theme_option_lines` from `../theme/theme_catalog`, and `apply_current_user_theme` from `../theme/theme_application`.
2. The preference store and every preference call site.
   - `src/localisation/locale.ts`: `resolve_locale_id(stored_language: string): Locale_id | undefined`, as in Design, The resolvers.
   - `src/theme/theme_catalog.ts`: `resolve_theme_id(stored_theme: string): Theme_id | undefined`.
   - `src/fonts/font_catalog.ts`: add `resolve_reading_font_id`, `resolve_code_font_id`, and `resolve_size_id`.
   - `src/diagnostics/file_log.ts`: add `log_unrecognised_preference`.
   - Create `src/storage/preference_store.ts` as in Design, The preference store, with its comments.
   - `src/theme/theme_application.ts`: `apply_current_user_theme` becomes `apply_theme`, reading `read_theme()`. The imports of `read_effective_current_user` and `resolve_theme_id` go.
   - `src/fonts/font_application.ts`: `apply_current_user_font` becomes `apply_font`, as in Design, The call sites.
   - `src/localisation/document_language.ts`: `apply_current_user_document_language` becomes `apply_document_language`; the doc comment of `locale_id_for_document_language` as in Comment texts.
   - `src/localisation/current_UI_strings.ts`: `active_locale_id` answers `read_language()`.
   - `src/app_router.ts`: import and call `apply_theme`, `apply_font`, and `apply_document_language`.
   - `src/pages/appearance_controls.ts`, `src/pages/user_appearance_page.ts`, `src/pages/onboarding/language_step.ts`, `src/pages/onboarding/visual_representation_step.ts`, `src/visual_representation/visual_representation_scene_image.ts`, `src/otis/otis_user_context.ts`, and `src/conversation_history/sort_conversation_flow.ts`: as in Design, The call sites.
   - `src/thinking_visuals/visuals/blank_screen.ts` and `src/thinking_visuals/thinking_visual_shelf.ts`: as in Design, The call sites.
   - `src/ui/column_width.ts` with its doc comment, `src/ui/fixed_actions.ts`, and `src/styles/app.css`: as in Design, The call sites and Comment texts.
   - `src/pages/prompt_box.ts`: the prompt box size only, with its comment. The unsent prompts and the `user_id` capture stay until step 5, so `read_current_user` stays imported; `update_current_user` goes.
   - `src/thinking_visuals/panels/world_panels.ts`: import from `src/storage/preference_store.ts`.
   - `src/diagnostics/log_export_overlay.ts`: the comment above `const text` only, as in Comment texts.
   - `src/storage_failure_notice.ts` and `src/database_upgrade_notice.ts`: the comment texts.
   - `src/storage/user_store.ts` is not changed in this step; its preference fields and functions lose their callers and go in step 3.
3. The watch time store and the reduced user record.
   - Create `src/storage/watch_time_by_world_store.ts` as in Design, The watch time store.
   - `src/pages/conversation_page.ts` and `src/otis/dynamic_intents.ts`: import from the new store.
   - `src/storage/user_store.ts`: as in Design, The user store. `Stored_user`, `validate_stored_user`, and `append_new_user` hold `user_id` and `username` only; delete `read_effective_current_user`, `update_effective_current_user`, `read_expert_world_ids`, `write_expert_world_membership`, `accumulate_watch_time`, `read_watch_time_by_world`, `add_watch_time`, `expect_string_or_null`, and the imports that lose their last use.
4. The three former session-state values.
   - Create `src/storage/active_conversation_id_store.ts`, `src/storage/onboarding_resume_step_store.ts`, and `src/storage/folded_categories_store.ts` as in Design, with their comments.
   - `src/initial_route.ts`, `src/ui/fixed_actions.ts`, `src/pages/home_page.ts`, `src/pages/conversation_session.ts`, `src/storage/conversation_store.ts` (`read_active_conversation`), `src/pages/onboarding/onboarding.ts`, and `src/pages/onboarding/meet_otis_step.ts`: switch to the new stores and the renamed functions, as in Design, The call sites.
   - `src/storage/session_state_store.ts` stays in this step, because `src/backup/archive_validation.ts` and `src/storage/user_deletion.ts` still import it; it goes in step 6.
5. The unsent prompt entries.
   - `src/storage/unsent_prompt_store.ts`: rewrite as in Design, The unsent prompts, with its comments.
   - `src/pages/prompt_box.ts`: the unsent prompt calls without a user id and the user id read in `handle_send`, as in Design, The call sites.
   - `src/otis/conversation_turn.ts`: `remove_unsent_prompt(parts.conversation_id)`.
   - `src/storage/conversation_store.ts`: `delete_conversation` with `conversation_deleted` and its comment.
   - `src/storage/user_deletion.ts`: remove the import and the call of `delete_unsent_prompts`.
   - `src/backup/archive_validation.ts`: remove the import of `unsent_prompts_key_prefix` and `validate_stored_unsent_prompts`, and the branch `if (key.startsWith(unsent_prompts_key_prefix)) return validate_stored_unsent_prompts;` in `JSON_entry_validator_for`.
6. The restore's validators and the deletion of the session state.
   - `src/backup/archive_validation.ts`: `JSON_entry_validators` holds the five exact keys; delete `JSON_entry_validator_for` and use `JSON_entry_validators.get(key)` in `assert_archived_entries_valid`, with the comment moved as in Comment texts; replace the import of `session_state_key_prefix` and `validate_stored_session_state` with the imports of `expert_world_ids_storage_key` and `validate_expert_world_ids` (`../storage/preference_store`), `watch_time_by_world_storage_key` and `validate_watch_time_by_world` (`../storage/watch_time_by_world_store`), and `folded_categories_storage_key` and `validate_folded_categories` (`../storage/folded_categories_store`).
   - `src/storage/user_deletion.ts`: remove the import and the call of `delete_session_state`.
   - Delete `src/storage/session_state_store.ts`.

## Documentation

The main model writes these statements after the tests pass.

- `documentation/platform/data_and_storage.md` — the introduction paragraph; localStorage and sessionStorage; Unreadable stored data; Data model; Unsent prompts and atomic turns, The unsent prompt; Backup and restore, Restore.
- `documentation/experience/application_flow.md` — Fixed actions and inline controls (the Home fixed action, the Home page entry, and the paragraph on `src/initial_route.ts`); Conversation start; Conversation; Column width and prompt box size ("per-user sizing preferences").
- `documentation/experience/conversation_history.md` — Data model; Home — the shelf.
- `documentation/experience/thinking_visuals.md` — Glossary (Friendly mode / Expert mode); The worlds (`blank_screen`); In-visual tuning; Watch time: recorded per world, summed for the one earned intent.
- `documentation/experience/cloud_worlds_consolidation.md` — The driver/author split and the panels.
- `documentation/experience/thinking_time.md` — The thinking visuals (Blank screen).
- `documentation/onboarding/onboarding.md` — The steps (Language); Resume.
- `documentation/platform/internationalisation.md` — The seam (`locale.ts`, `current_UI_strings.ts`, `document_language.ts`); Locale-first onboarding.
- `documentation/platform/technology.md` — Diagnostics log (the recorded events and the export's language); Theming.
- `documentation/Otis_Manual.md` — Overview; Configuration, Users; Configuration, Appearance; Glossary.
- `documentation/Terminology.md` — a new section Preference.
- `Tasks/Notes/data_vaulting_map.md` — Rules; Unvaulted in practice: language; The mapping, Unvaulted (`folded_category_ids` becomes `folded_categories`).
- `Tasks/Notes/persisted_shape_check.md` — Findings, Session state field `turn_draft`; Findings, Theme id `pastel`.

## Asserted behaviours

Each behaviour runs on an empty localStorage unless it names a stored entry. "Logs" means that `log_unrecognised_preference` (`src/diagnostics/file_log.ts`) is called, observed through a mock of that module.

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
- Each preference write stores its value while no user record and no `otis_dio_current_user_id` exist.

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
- `set_active_conversation_id("c1")` stores `"c1"` while no `otis_dio_current_user_id` exists.
- After `save_onboarding_resume_step("welcome")`, `otis_dio_onboarding_resume_step` holds the string `"welcome"` and `read_onboarding_resume_step()` answers `"welcome"`.
- After `save_onboarding_resume_step("welcome")` and `clear_onboarding_resume_step()`, `otis_dio_onboarding_resume_step` is absent and `read_onboarding_resume_step()` answers `null`.
- With `otis_dio_folded_categories` absent, `read_folded_categories()` answers `[]`.
- After `set_category_folded("a", true)`, `otis_dio_folded_categories` holds the JSON text `["a"]`.
- After `set_category_folded("a", true)` and `set_category_folded("b", true)`, `read_folded_categories()` answers `["a", "b"]`.
- After `set_category_folded("a", true)`, `set_category_folded("b", true)`, and `set_category_folded("a", false)`, `read_folded_categories()` answers `["b"]`.
- After `set_category_folded("a", true)` and `set_category_folded("a", false)`, `otis_dio_folded_categories` is absent.
- `set_category_folded("a", false)` on an absent entry leaves `otis_dio_folded_categories` absent.
- With `otis_dio_folded_categories` holding `[1]`, `read_folded_categories()` throws `Storage_failure` with the location `the storage entry "otis_dio_folded_categories", field "[0]"`.
- With `otis_dio_active_conversation_id` holding the id of a stored conversation, `read_active_conversation()` answers that conversation.

### Unsent prompts

- After `save_unsent_prompt("c1", "hello")`, `otis_dio_unsent_prompt_c1` holds the string `"hello"` and `read_unsent_prompt("c1")` answers `"hello"`.
- With no entry for `"c1"`, `read_unsent_prompt("c1")` answers `null`.
- After `save_unsent_prompt("c1", "hello")` and `save_unsent_prompt("c1", "   ")`, `otis_dio_unsent_prompt_c1` is absent.
- After `save_unsent_prompt("c1", "hello")` and `remove_unsent_prompt("c1")`, `otis_dio_unsent_prompt_c1` is absent.
- After `save_unsent_prompt("c1", "one")` and `save_unsent_prompt("c2", "two")`, `remove_unsent_prompt("c1")` leaves `otis_dio_unsent_prompt_c2` holding `"two"`.
- `save_unsent_prompt("c1", "hello")` stores the text while no `otis_dio_current_user_id` exists.
- After `delete_conversation(id)` of a stored conversation, `otis_dio_unsent_prompt_<id>` is absent.
- After `delete_conversation("missing")` for an id with no stored conversation, `otis_dio_unsent_prompt_missing` still holds its text.
- A prompt box created on the Conversation page for a conversation with `otis_dio_unsent_prompt_<conversation_id>` holding `"draft"` shows `"draft"` in its textarea.
- After a conversation turn ends in `reply_ready`, `otis_dio_unsent_prompt_<conversation_id>` is absent.
- After a conversation turn ends in `reply_failed`, `otis_dio_unsent_prompt_<conversation_id>` still holds its text.

### Applying the preferences

- With `otis_dio_theme` holding `"dark"`, `apply_theme()` sets `document.documentElement.dataset.theme` to `"dark"`.
- With `otis_dio_theme` holding `"pastel"`, `apply_theme()` sets `document.documentElement.dataset.theme` to `"light"`.
- With `otis_dio_reading_font` holding `"dejavu_serif"`, `apply_font()` sets `--font-body` on the root to the `css_font_family` of the `dejavu_serif` entry of `reading_font_options`.
- With `otis_dio_font_size` holding `"large"`, `apply_font()` sets the root's `style.fontSize` to `"120%"`.
- With `otis_dio_language` holding `"espanol"`, `apply_document_language()` sets `document.documentElement.lang` to `"es"`.
- With `otis_dio_language` holding `"deutsch"`, `current_UI_strings()` answers `UI_strings_deutsch`.
- With `otis_dio_wide_column` absent, `toggle_wide_column({ name: "conversation" })` returns `true`, `otis_dio_wide_column` holds `"true"`, and the root carries `data-wide-column`.
- With `otis_dio_prompt_box_maximized` holding `"true"`, a newly created prompt box carries the class `prompt-box-maximized`.
- With `otis_dio_visual_representation` holding `"none"`, `build_visual_representation_scene_image("sit_with_me", "")` answers `null`.

### The restore

- An archive whose `local_storage` holds `otis_dio_folded_categories` as `[1]` is refused with `Archive_validation_error` at the location `the archived entry "otis_dio_folded_categories", field "[0]"`.
- An archive whose `local_storage` holds `otis_dio_expert_world_ids` as `"x"` is refused with `Archive_validation_error` at the location `the archived entry "otis_dio_expert_world_ids", field "record"`.
- An archive whose `local_storage` holds `otis_dio_watch_time_by_world` as `{"clouds_in_the_sky":"a"}` is refused with `Archive_validation_error` at the location `the archived entry "otis_dio_watch_time_by_world", field "clouds_in_the_sky"`.
- An archive whose `local_storage` holds `otis_dio_folded_categories` as `not json` is refused with `Archive_validation_error` at the location `the archived entry "otis_dio_folded_categories"`.
- An archive whose `local_storage` holds `otis_dio_unsent_prompt_c1` as `{` passes `assert_archived_state_valid`.
- An archive whose `local_storage` holds `otis_dio_session_state.u1` as `{` passes `assert_archived_state_valid`.
- An archive whose `local_storage` holds `otis_dio_theme` as `pastel` passes `assert_archived_state_valid`.

### Not asserted

A later step of the milestone changes these behaviours, so the test-writer leaves them out:

- `determine_initial_route` and `current_user_past_onboarding`, which read `read_current_user()` until the step "Onboarding without users" introduces the onboarding completion flag.
- The roster: `validate_stored_user`, `validate_stored_user_roster`, `append_new_user`, `update_current_user`, and the restore's validation of `otis_dio_users`.
- `delete_user` and what it leaves in localStorage.
- The guards on `read_current_user()` in `create_prompt_box`'s `handle_send`, `run_conversation_turn`, `build_user_context_for_current_user`, `render_home`, `render_user_appearance_page`, and `initialize_meet_otis_step`.
- The user id that `create_prompt_box` passes to `start_conversation_turn`.

## Out of scope

- The other steps of `Milestones/one_install_one_person.milestone.md`. This plan neither plans them nor removes code they own.
- "The storage prefix" is built. Its storage names and `Prefixed_storage_identifier` stay.
- "The database without users" deletes `user_id` from every record, key, and index of the personal data database, and renames the identifiers of that area. `parts.user_id` in `src/otis/conversation_turn.ts` stays in this step, because the tool bundles pass it to the database.
- "Onboarding without users" deletes the roster, `current_user_id`, `onboarding_user_id`, the name step, the Users page, the username field, the readability check at boot (`assert_user_records_readable`), the seven guards, and the `session_storage` area of the storage seam, introduces the onboarding completion flag, and renames `render_user_appearance_page`. In this step `read_current_user`, `read_current_user_id`, the roster with `user_id` and `username`, and `begin_or_resume_onboarding_user` stay.
- "Test reconciliation" changes the files under `tests/`. This step changes none.
- `src/storage/technical_config_storage.ts` keeps its reads, which log nothing.
- The whitelist of unvaulted values in `Tasks/Notes/data_vaulting_map.md`: the storage seam keeps its rule.
- The version numbers `database_version`, `log_database_version`, and `backup_format_version`.
