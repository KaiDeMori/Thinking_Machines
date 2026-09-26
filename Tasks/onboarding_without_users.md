# Onboarding without users

This plan carries out the step "Onboarding without users" of `Milestones/one_install_one_person.milestone.md`. The chapters Terminology, Facts, Decisions, and Out of scope of that file, and its step "Onboarding without users" with the list of texts under it, are the specification. Their decisions are closed. Onboarding runs once per install and ends with the onboarding completion flag, the restore offer on the Technical configuration page appears while no trace is stored, and every part of the removed user is deleted: the roster, `current_user_id`, `onboarding_user_id`, the name step, the username field, the Users page, the guards that act on the absence of a current user, and the readability check at boot.

## Design

### The onboarding completion flag

A new module, `src/storage/onboarding_completion_flag_store.ts`, owns the localStorage string entry `otis_dio_onboarding_completion_flag`, because each storage module is named after its entries.

- The key constant `onboarding_completion_flag_storage_key: Prefixed_storage_identifier = "otis_dio_onboarding_completion_flag"` is module-private. Its comment: `// localStorage, not IndexedDB: the router reads the flag at boot, before any async work runs, so the read must be synchronous.`
- `read_onboarding_completion_flag(): boolean` answers `read_string_entry({ key }) === "true"`. Any other value, and an absent entry, reads as not set. Its comment: `// Any value other than "true" reads as not set: a lost flag runs onboarding again, and meet-Otis finds its wrapped meeting, so nothing is discarded.`
- `set_onboarding_completion_flag(): void` writes the string `"true"` through `write_string_entry`.
- Nothing clears the flag. `tabula_rasa` removes it with every other `otis_dio_` key, and a restore replaces it, because the Backup takes every `otis_dio_` key outside its exclusions.

Until implementation step 8 the seam still takes `area`, so the two functions pass `area: "local_storage"` until then (Implementation steps).

### The initial route

`determine_initial_route` (`src/initial_route.ts`) reads the flag in place of the current user:

```ts
export function determine_initial_route(): Route {
  if (read_stored_api_key() === null) return { name: "technical_config" };
  if (!read_onboarding_completion_flag()) {
    const onboarding_resume_step = read_onboarding_resume_step();
    return {
      name: "onboarding",
      step: is_resumable_onboarding_step(onboarding_resume_step) ? onboarding_resume_step : "language",
    };
  }
  if (read_active_conversation_id() !== null) return { name: "conversation" };
  return { name: "home" };
}
```

- `resumable_onboarding_steps` is `["appearance", "visual_representation", "welcome", "meet_otis"]`: every step from `appearance` on. `language` is not in the list, because the language step is the start either way.
- While the flag is set, a saved resume step is not read. A resume step left by a flow that ended before this step changes nothing once the flag is set.
- The import of `read_current_user` goes.

### The onboarding steps without `name`

- `Onboarding_step` (`src/app_router.ts`) is `"language" | "appearance" | "visual_representation" | "welcome" | "meet_otis"`, in that order.
- `src/pages/onboarding/name_step.ts` is deleted. Its call of `load_custom_styles()` goes with it: the custom styles are not per user, and `src/main.ts` loads them once at boot.
- `render_onboarding_step` (`src/pages/onboarding/onboarding.ts`) saves the resume step for every step except `language`: `if (step !== "language") save_onboarding_resume_step(step);`, with the comment `// Every step from appearance on is saved, so a reload resumes onboarding where it was left; the language step is the start either way.` The `case "name"` and the import of `render_name_step` go.
- `render_appearance_step`: the forward step navigates to `{ name: "onboarding", step: "visual_representation" }`.
- `render_language_step`: `choose` calls `write_language(language)` and navigates to `{ name: "onboarding", step: "appearance" }`. The call of `begin_or_resume_onboarding_user()` and its import go. Choosing a language creates no record and writes nothing to sessionStorage.
- `log_onboarding_step` takes the step as a `string` and does not change.

### The meet-Otis `Continue`

In `initialize_meet_otis_step` (`src/pages/onboarding/meet_otis_step.ts`):

- `continue_to_next_step` calls `set_onboarding_completion_flag()`, then `clear_onboarding_resume_step()`, then `navigate({ name: "home" })`.
- The branch `const current_user = read_current_user(); if (!current_user) { … return; }` is deleted with nothing in its place, and the import of `read_current_user` goes. The page always runs the discard, the empty person information, and the meeting.
- `continue_button.hidden = !wrapped` stays: `Continue` shows only when the meeting is wrapped, so the wrap is the only route to Home and to the flag.
- The alt text of the scene is `text.onboarding.meet_otis.scene_alt` in place of the English string literal.

### The Home and Configuration fixed actions on the Technical configuration page

In `src/ui/fixed_actions.ts`:

- `current_user_past_onboarding` is deleted. The `case "technical_config":` of `home_action_for` returns the Home action when `read_onboarding_completion_flag()` answers `true`, else `null`; the `case "technical_config":` of `configuration_action_for` does the same with the Configuration action.
- The comment of the deleted function, `// A person inside onboarding reaches Home only through the meeting's forward step, also while no API key is stored.`, moves verbatim above the `case "technical_config":` of `home_action_for`.
- The imports of `read_current_user` and `read_onboarding_resume_step` go; `read_onboarding_completion_flag` is imported.
- `case "users":` goes from both switches with the route (The deletion of the removed user, Pages and routes).

### The trace check

A trace is a localStorage key the Backup takes, other than the keys `src/storage/technical_config_storage.ts` owns, or a record in any object store of the personal data database (`Milestones/one_install_one_person.milestone.md`, Terminology). The check looks for emptiness only and validates nothing.

The check reads localStorage keys by enumeration and opens the database, so it lives under `src/backup/`, which is on the allowlist of the seam boundary check. It is a new module, `src/backup/trace_check.ts`, next to the module that decides which keys the Backup takes.

Two exports make it possible:

- `src/backup/persisted_state_transfer.ts`: `backed_up_local_storage_keys` becomes exported. Its body does not change. `is_backed_up_local_storage_key` stays module-private.
- `src/storage/technical_config_storage.ts`: a new export at the end of the module, after every key constant, because a module-level array cannot read a `const` declared after it:

```ts
// Every key this module owns. None of them is a trace (`is_any_trace_stored`), because the person sets each of them again in a few clicks.
export const technical_config_storage_keys: readonly string[] = [
  anthropic_api_key_storage_key,
  API_key_removal_flag_storage_key,
  cache_enabled_storage_key,
  cache_TTL_storage_key,
  otis_model_storage_key,
  otis_reasoning_effort_storage_key,
  model_selection_revealed_storage_key,
];
```

The five module-private key constants stay module-private.

`src/backup/trace_check.ts`:

```ts
import { log_uncaught_error } from "../diagnostics/file_log";
import { describe_thrown_value } from "../diagnostics/uncaught_error_logging";
import { count_records } from "../storage/seam/database_seam";
import { technical_config_storage_keys } from "../storage/technical_config_storage";
import { backed_up_local_storage_keys, read_live_object_store_names } from "./persisted_state_transfer";

/**
 * A trace is a localStorage key the Backup takes, other than the keys of the technical configuration, or a record in any object store of the personal data database.
 * The check looks for emptiness only and validates nothing: the existence of the database says nothing, because booting an install that holds nothing creates it.
 */
export async function is_any_trace_stored(): Promise<boolean> {
  if (backed_up_local_storage_keys().some((key) => !technical_config_storage_keys.includes(key))) return true;
  // read_live_object_store_names logs its own failure and halts on a refused upgrade.
  const store_names = await read_live_object_store_names();
  try {
    for (const store_name of store_names) {
      if ((await count_records({ store_name })) > 0) return true;
    }
  } catch (error) {
    // The page that calls this catches the failure, so it never reaches the global unhandled-rejection logging and would otherwise go unlogged.
    log_uncaught_error({ source: "is_any_trace_stored", detail: describe_thrown_value(error) });
    throw error;
  }
  return false;
}
```

- The localStorage part runs first and answers without opening the database when a key is a trace.
- The store names are read from the live database, so a store added later is covered without this module knowing about it, as in the Backup.
- `count_records` goes through the seam, whose `open_storage_database` reports a refused upgrade to its halt handler.
- The onboarding completion flag, the resume step, the preferences, the watch time, the usage records, and the unsent prompts are traces. The technical configuration keys, `otis_dio_logging_enabled`, and the dev gallery's keys are not, because the Backup does not take the last two and the first are excluded by the definition.

### The Technical configuration page

`render_technical_config_page` (`src/pages/technical_config_page.ts`) shows the page once the trace check has answered, all at once. It follows the shape of `render_home_page`:

```ts
export function render_technical_config_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();
  void render_technical_config(mount_point, navigate);
}
```

`render_technical_config(mount_point, navigate): Promise<void>` holds the whole of today's body, in this order:

1. It builds every element and attaches every listener exactly as today: `text`, `is_first_startup` with its comment, the headings, `api_key_input`, `test_button`, `outcome_line`, the cache controls, `model_section`, `refresh_test_enabled()`, `show_input_check()`, and `run_connection_test`. `has_current_user` and the import of `read_current_user` go.
2. It appends one comment node as a marker, before the check, with this comment above it: `// Nothing is appended before the trace check answers, so the page appears at once. A navigation or a halt notice that replaces the mount point in the meantime removes the marker, and the page then appends nothing.`

   ```ts
   const pending_marker = document.createComment("technical_config");
   mount_point.append(pending_marker);
   ```

3. It asks the check, with this comment above the `try`: `// The restore is offered while no trace is stored: such an install holds nothing of the person's that a restore would replace. The settings of this page are no trace, because they are set again in a few clicks.`

   ```ts
   let offers_restore = false;
   try {
     offers_restore = !(await is_any_trace_stored());
   } catch {
     // A check that failed has not shown that no trace is stored, so the page shows without the restore offer. The check has logged the failure.
   }
   if (!pending_marker.isConnected) return;
   pending_marker.remove();
   ```

4. It appends `page_heading`, `api_key_heading`, `api_key_input`, `test_button`, `outcome_line`, `caching_heading`, `cache_label`, and `model_section`, as today.
5. When `offers_restore` is `true`, it appends `restore_heading` and `build_restore_backup_control()`, as today. The old comment above the offer (`// A fresh install has nothing to overwrite …`) is deleted; the comment in item 3 replaces it.
6. Its last statement is `api_key_input.focus();`, with its comment unchanged.

The failure path of the check:

- A refused database upgrade halts the application inside the check: `read_live_object_store_names` and the seam report it to the halt handler, whose notice replaces the children of the mount point. The marker is then detached, and the page appends nothing.
- Any other failure is logged by the check. The page shows without the restore offer, with the API key field focused, so the API key can still be entered.

A navigation during the check: the router mounts the route's fixed actions before it calls the page's renderer, so the Home and Configuration fixed actions of a completed onboarding are clickable during the check. `render_route` empties the mount point with `replaceChildren`, which detaches the marker, so the old page appends nothing into the new one.

After a completed restore, `build_restore_backup_control` reloads the page. With no API key stored, boot routes to this page again, and the check finds the restored traces, so the offer is gone.

### The storage seam without sessionStorage

In `src/storage/seam/local_storage_seam.ts`:

- `Browser_storage_area` and `select_storage_area` are deleted.
- `read_string_entry(parts: { key: Prefixed_storage_identifier })`, `write_string_entry(parts: { key: Prefixed_storage_identifier; value: string })`, and `remove_entry(parts: { key: Prefixed_storage_identifier })` lose `area` and call `window.localStorage.getItem`, `setItem`, and `removeItem` directly, after `assert_usable_entry_key(parts.key)` as today.
- Every caller drops `area: "local_storage"`: `src/storage/active_conversation_id_store.ts`, `src/storage/folded_categories_store.ts`, `src/storage/onboarding_completion_flag_store.ts`, `src/storage/onboarding_resume_step_store.ts`, `src/storage/preference_store.ts`, `src/storage/technical_config_storage.ts`, `src/storage/unsent_prompt_store.ts`, and `src/storage/usage_records_store.ts`.

After this, no file under `src/` outside `src/dev/lab/` contains the text `sessionStorage`.

### The deletion of the removed user

#### Storage

- `src/storage/user_store.ts` is deleted, with `Stored_user`, `validate_stored_user`, `validate_stored_user_roster`, `users_storage_key`, the keys `otis_dio_current_user_id` and `otis_dio_onboarding_user_id`, and every function in it, `create_user` included.
- `src/storage/user_deletion.ts` is deleted with `delete_user`. Nothing replaces user deletion.
- `src/backup/archive_validation.ts`: the entry `[users_storage_key, validate_stored_user_roster]` of `JSON_entry_validators` and its import go. `JSON_entry_validators` holds four entries. An archived `otis_dio_users` passes the restore unvalidated, as every entry without a validator does.

#### Boot

In `src/main.ts`:

- The comment `// Read the user records before anything else, …`, the call `assert_user_records_readable();`, the call `clear_onboarding_user_id();`, and their import go. This deletes the readability check at boot.
- The `try` block keeps `void load_custom_styles();` and the navigation to `determine_initial_route()`. The `catch` block does not change.

#### Pages and routes

- The route `{ name: "users" }` goes from `Route` and from the `switch` of `render_route` (`src/app_router.ts`), with the import of `render_users_page`.
- `src/pages/users_page.ts` and `src/styles/users.css` are deleted. `src/styles/users.css` is imported only by `src/pages/users_page.ts`.
- `render_config_hub_page` (`src/pages/config_hub_page.ts`): `users_button` goes, with its entry in `mount_point.append`. The entries are Appearance, Technical config, Backup and restore, Re-read the intro, the Manual link, and the Diagnostics log, in that order.
- The Appearance page moves from `src/pages/user_appearance_page.ts` to `src/pages/appearance_page.ts`, and `render_user_appearance_page` is `render_appearance_page`, its recursive call and the router's call included. The page loses the guard (`const current_user = read_current_user(); if (!current_user) { navigate({ name: "home" }); return; }`), `name_heading`, `username_control`, the two entries in `build_appearance_layout`, and `build_username_control` with its comment. `build_appearance_layout` receives `language_heading`, `language_group`, `build_appearance_controls()`, `visual_heading`, and `visual_group`. The `navigate` parameter keeps its use in the recursive call.

#### The guards

The guards that act on the absence of a current user are deleted with nothing in their place:

- `render_home` (`src/pages/home_page.ts`): the check that navigates to onboarding at `language`.
- `render_conversation_start` (`src/pages/conversation_start_page.ts`): the check that navigates to Home.
- `render_user_appearance_page`: the check that navigates to Home (Pages and routes, above).
- `run_conversation_turn` (`src/otis/conversation_turn.ts`): the check that returns `could_not_complete` with "No current user for this turn.".
- `handle_send` (`src/pages/prompt_box.ts`): the line `if (!read_current_user_id()) return;`.
- `build_recall_context` (`src/otis/recall_context.ts`): the line that returns `assemble_recall_context(null, null)`. The function reads the notebook and the person information and assembles them.
- `has_any_conversation` (`src/otis/dynamic_intents.ts`): the line that returns `false`. The function answers `(await read_conversation_count()) > 0`, and `read_conversation_count` keeps its default `count_conversations`.
- `read_listener_taste` (`src/thinking_visuals/thinking_visual_content.ts`): the line that returns `""`.
- `list_conversations` (`src/dev/conversation_history_console_helper.ts`): the check that logs "No current user." and returns.

Each of these files loses its import from `src/storage/user_store.ts`.

#### UI strings

In `src/localisation/UI_strings_contract.ts` and in `src/localisation/UI_strings_english.ts`, `src/localisation/UI_strings_deutsch.ts`, and `src/localisation/UI_strings_espanol.ts`:

- Deleted: the key `config_hub.users`, the group `users`, the group `create_user`, and the key `appearance.name_heading`.
- Added: the key `onboarding.meet_otis.scene_alt: string`, as the last member of the group `onboarding.meet_otis` (Interface texts).
- Changed: `backup_restore.backup_explanation` and the paragraph of `backup_restore.confirm_overwrite` after the question (Interface texts).

### The renames

- `render_user_appearance_page` is `render_appearance_page`, in `src/pages/appearance_page.ts`.
- `to_user` in `Tool_entry_renderer` (`src/otis/tool_entry_registry.ts`) is `to_person`, in the interface, in `render_entries_to_user`, in `ruse_generator_entry_renderer` (`src/otis/ruse_generator_tool.ts`), and in `conversation_history_write_entry_renderer` (`src/conversation_history/conversation_history_write_tools.ts`).
- `render_entries_to_user` is `render_entries_to_person`, in `src/otis/tool_entry_registry.ts` and at its call and import in `src/pages/conversation_page.ts`.
- `current_user_past_onboarding`, `has_current_user`, and `users_button` are deleted with their code, not renamed.

`user_prompt` in `Stored_turn`, `user_message` in `Stored_meeting_turn`, `compose_new_user_message`, `compose_rather_not_say_user_message`, `new_user_message`, `user_content`, and every `role: "user"` name the message role `user` of the Anthropic API and keep their names. The files under `src/dev/lab/` are not edited.

### Comment texts

Each change replaces the quoted text inside the named comment; the rest of the comment stays.

- `src/ui/file_download.ts`, the doc comment of `trigger_file_download`: "the user's browser setting" is "the person's browser setting".
- `src/backup/restore_backup.ts`, the doc comment of `restore_from_backup_file`: "before the user is asked anything" is "before the person is asked anything".
- `src/thinking_visuals/custom_style_dialog.ts`, the doc comment of `open_custom_style_dialog`: "when the user commits, deletes, or dismisses" is "when the person commits, deletes, or dismisses".
- `src/thinking_visuals/panels/world_panels.ts`, the doc comment of `create_world_panels`: "persisted to the current user per world" is "persisted per world". The last sentence reads `The expert flag is read from and persisted per world.`
- `src/styles/thinking_visual_shelf.css`, the comment above `.thinking-visual-shelf__band`: "the user band" is "the custom style band". The line break inside the comment stays where it is.
- `src/thinking_visuals/visuals/blank_screen.ts`, the comment on the pace constants: "never user settings" is "never preferences".
- `src/thinking_visuals/visuals/fractal_clouds.ts`, the comment on the off-screen reach: "only the displacement scale is user-tunable" is "only the displacement scale is tunable, in the Clouds panel". The attribute `filterUnits="userSpaceOnUse"` is SVG and stays.
- `src/anthropic/anthropic_client_seam.ts`, the comment above the `input_transformations` warning: "where the user verifies sessions" is "where sessions are verified".
- `src/dev/thinking_visuals_gallery.ts`, the comment on the panel visibility of the outgoing scene: "exactly where the user last put it" is "exactly as it was last set".
- `src/storage_failure_notice.ts`, the doc comment of `render_storage_failure_notice`: "when persisted user data cannot be read" is "when stored data cannot be read".
- `src/otis/ruse_generator_tool.ts`, the comment in `to_otis` of `ruse_generator_entry_renderer`: "matching the to_user rendering verbatim" is "matching the to_person rendering verbatim".
- `src/anthropic/anthropic_models.ts`, the doc comment above `otis_model`: "never user-selectable" is "never selectable", and each paragraph of that comment is one line. The whole comment:

```ts
/**
 * otis_model and otis_reasoning_effort are the defaults of the per-install selection in technical_config_storage.ts (read_selected_otis_model / read_selected_reasoning_effort) — still edited by hand here, but a person can override either one on the Technical Configuration page.
 *
 * otis_model runs the main conversation turn and onboarding: TBD in production, Sonnet in testing and development. auxiliary_model runs the connection test and the quick thinking-time side-calls: Haiku throughout, never selectable.
 */
```

Comments that describe the removed user and are not in the step's list:

- `current_user_past_onboarding` (`src/ui/fixed_actions.ts`): deleted; its comment moves as in The Home and Configuration fixed actions.
- The comment above the restore offer in `render_technical_config_page`: replaced as in The Technical configuration page.
- The comment above `assert_user_records_readable()` in `src/main.ts`: deleted with the call.
- The comment of `build_username_control`: deleted with the function.

The message role `user` stays in comments, for example "the user's message" in `src/storage/conversation_store.ts`, "no new user message" in `src/anthropic/anthropic_client_seam.ts`, and "The new user prompt" in `src/diagnostics/file_log.ts`.

### Interface texts

`backup_restore.backup_explanation`:

- English: "A backup holds everything Otis stores in this browser: your conversations, notebook, custom styles, and settings. The API key and the diagnostics log are not included."
- German: "Ein Backup enthält alles, was Otis in diesem Browser speichert: deine Konversationen, dein Notizbuch, deine eigenen Stile und deine Einstellungen. Der API-Key und das Diagnose-Log sind nicht enthalten."
- Spanish: "Una copia de seguridad contiene todo lo que Otis guarda en este navegador: tus conversaciones, tu cuaderno, tus estilos personalizados y tus ajustes. La clave de API y el registro de diagnóstico no se incluyen."

The paragraph of `backup_restore.confirm_overwrite` after the question and its `\n\n`; the question line does not change:

- English: "Everything Otis currently stores in this browser — your conversations, notebook, custom styles, and settings — will be replaced. This cannot be undone."
- German: "Alles, was Otis derzeit in diesem Browser speichert — deine Konversationen, dein Notizbuch, deine eigenen Stile und deine Einstellungen — wird ersetzt. Das lässt sich nicht rückgängig machen."
- Spanish: "Todo lo que Otis guarda actualmente en este navegador — tus conversaciones, tu cuaderno, tus estilos personalizados y tus ajustes — se sustituirá. Esto no se puede deshacer."

`onboarding.meet_otis.scene_alt`:

- English: "Otis sits beside you, taking in who you are as you first meet."
- German: "Otis sitzt neben dir und nimmt beim ersten Kennenlernen wahr, wer du bist."
- Spanish: "Otis está sentado a tu lado, descubriendo quién eres en este primer encuentro."

The description of `read_otis_manual_tool` (`src/otis/otis_manual_tool.ts`) loses "end-user". Its first sentence is "Read the manual for this app — the manual the person can open for themselves." The rest of the description does not change.

### Stored values written before this step

- An install that completed onboarding before this step has no onboarding completion flag. Onboarding runs again, and meet-Otis finds the wrapped meeting and shows `Continue`, which sets the flag. This is the accepted case of a lost flag.
- `otis_dio_users` and `otis_dio_current_user_id` stay in localStorage where they exist. Nothing reads them. They are `otis_dio_` keys, so the Backup takes them and they count as traces.
- `otis_dio_onboarding_user_id` stays in sessionStorage where it exists, until the tab closes. Nothing reads it.
- After this step, the dev storage on localhost is cleared with `tabula_rasa`, because it holds `otis_dio_users` and `otis_dio_current_user_id` and no onboarding completion flag. The person runs it; no implementation step does.

## Implementation steps

The gate of every step: `tsc` reports no errors in any file under `src/`. Errors in files under `tests/` are listed in the step's report, not fixed. No step changes a file under `tests/` or `documentation/`. Each step names the state it leaves for a later step, and an implementer does not anticipate a later step.

Every step also adjusts the imports its changes require. An import that loses its last use goes in the same step, because `tsconfig.json` sets `noUnusedLocals` and `noUnusedParameters`, so an unused import, local, or parameter fails `tsc`.

1. The onboarding completion flag store.
   - Create `src/storage/onboarding_completion_flag_store.ts` as in Design, The onboarding completion flag, with `area: "local_storage"` in both seam calls; step 8 removes it.
   - Gate: `tsc` passes, because the step only adds a module.
2. The trace check.
   - `src/storage/technical_config_storage.ts`: add `technical_config_storage_keys` at the end of the module, as in Design, The trace check.
   - `src/backup/persisted_state_transfer.ts`: export `backed_up_local_storage_keys`.
   - Create `src/backup/trace_check.ts` as in Design, The trace check.
   - Gate: `tsc` passes, because the step only adds code and widens one export.
3. Onboarding without the name step, ended by the flag.
   - `src/app_router.ts`: `Onboarding_step` without `"name"`.
   - Delete `src/pages/onboarding/name_step.ts`.
   - `src/pages/onboarding/onboarding.ts`: the resume step saved for every step except `language`, with its comment; the `case "name"` and the import of `render_name_step` go.
   - `src/pages/onboarding/appearance_step.ts`: the forward step navigates to `visual_representation`.
   - `src/pages/onboarding/language_step.ts`: `choose` without `begin_or_resume_onboarding_user()`.
   - `src/localisation/UI_strings_contract.ts`: add `scene_alt: string;` as the last member of `onboarding.meet_otis`. `src/localisation/UI_strings_english.ts`, `src/localisation/UI_strings_deutsch.ts`, and `src/localisation/UI_strings_espanol.ts`: add `scene_alt` as the last member of `onboarding.meet_otis`, with the texts of Design, Interface texts.
   - `src/pages/onboarding/meet_otis_step.ts`: as in Design, The meet-Otis `Continue`.
   - `src/initial_route.ts`: as in Design, The initial route.
   - `src/ui/fixed_actions.ts`: as in Design, The Home and Configuration fixed actions, except `case "users":`, which stays until step 6.
   - `src/main.ts`: as in Design, The deletion of the removed user, Boot.
   - Gate: `tsc` passes in `src/`, because every caller of `render_name_step`, `begin_or_resume_onboarding_user`, `clear_onboarding_user_id`, `assert_user_records_readable`, and `current_user_past_onboarding` changes in this step, and a switch over `Onboarding_step` has no `case "name"` left. The exports of `src/storage/user_store.ts` that lose their callers stay until step 7; an unused export is no `tsc` error.
4. The Technical configuration page with the trace check.
   - `src/pages/technical_config_page.ts`: as in Design, The Technical configuration page, with its comments; `is_any_trace_stored` is imported from `src/backup/trace_check.ts`, and the import of `read_current_user` goes.
   - Gate: `tsc` passes in `src/`, because the signature of `render_technical_config_page` does not change.
5. The guards.
   - Delete the guards in `src/pages/home_page.ts`, `src/pages/conversation_start_page.ts`, `src/otis/conversation_turn.ts`, `src/pages/prompt_box.ts`, `src/otis/recall_context.ts`, `src/otis/dynamic_intents.ts`, `src/thinking_visuals/thinking_visual_content.ts`, and `src/dev/conversation_history_console_helper.ts`, as in Design, The deletion of the removed user, The guards. The guard of the Appearance page stays until step 7.
   - In `render_home` and `render_conversation_start`, the local `current_user` goes with its check; the functions stay async and append the page after their reads, as today.
   - Gate: `tsc` passes in `src/`, because each deletion removes a check and its import and nothing else reads the removed locals.
6. The Users page.
   - Delete `src/pages/users_page.ts`, `src/styles/users.css`, and `src/storage/user_deletion.ts`.
   - `src/app_router.ts`: the route `{ name: "users" }`, its `case`, and the import of `render_users_page` go.
   - `src/ui/fixed_actions.ts`: `case "users":` goes from `home_action_for` and from `configuration_action_for`.
   - `src/pages/config_hub_page.ts`: `users_button` goes, as in Design, The deletion of the removed user, Pages and routes.
   - `src/localisation/UI_strings_contract.ts` and the three catalogs: delete `config_hub.users` and the group `users`.
   - Gate: `tsc` passes in `src/`, because `src/pages/users_page.ts` was the only reader of the group `users`, `src/pages/config_hub_page.ts` the only reader of `config_hub.users`, `src/pages/users_page.ts` the only importer of `src/storage/user_deletion.ts`, and every switch over `Route` loses its `case "users":` in this step.
7. The Appearance page and the roster.
   - Create `src/pages/appearance_page.ts` from `src/pages/user_appearance_page.ts` as in Design, The deletion of the removed user, Pages and routes, with `render_appearance_page`, and delete `src/pages/user_appearance_page.ts`.
   - `src/app_router.ts`: import `render_appearance_page` from `./pages/appearance_page` and call it in `case "appearance":`.
   - `src/localisation/UI_strings_contract.ts` and the three catalogs: delete `appearance.name_heading` and the group `create_user`.
   - `src/backup/archive_validation.ts`: the roster entry of `JSON_entry_validators` and its import go, as in Design, The deletion of the removed user, Storage.
   - Delete `src/storage/user_store.ts`.
   - Gate: `tsc` passes in `src/`, because the Appearance page was the last reader of `appearance.name_heading`, the deleted name step the only reader of `create_user`, and the Appearance page and `src/backup/archive_validation.ts` the last importers of `src/storage/user_store.ts`.
8. The storage seam without sessionStorage.
   - `src/storage/seam/local_storage_seam.ts`: as in Design, The storage seam without sessionStorage.
   - Drop `area: "local_storage"` from every call in `src/storage/active_conversation_id_store.ts`, `src/storage/folded_categories_store.ts`, `src/storage/onboarding_completion_flag_store.ts`, `src/storage/onboarding_resume_step_store.ts`, `src/storage/preference_store.ts`, `src/storage/technical_config_storage.ts`, `src/storage/unsent_prompt_store.ts`, and `src/storage/usage_records_store.ts`.
   - Gate: `tsc` passes in `src/`, because every caller of `read_string_entry`, `write_string_entry`, and `remove_entry` changes in this step, and `src/storage/user_store.ts`, the only caller that passed `"session_storage"`, is gone since step 7.
9. The renames, the comment texts, and the interface texts.
   - `src/otis/tool_entry_registry.ts`, `src/otis/ruse_generator_tool.ts`, `src/conversation_history/conversation_history_write_tools.ts`, and `src/pages/conversation_page.ts`: `to_person` and `render_entries_to_person`, as in Design, The renames.
   - Every comment of Design, Comment texts, in its file.
   - `src/otis/otis_manual_tool.ts`: the description of `read_otis_manual_tool`, as in Design, Interface texts.
   - `src/localisation/UI_strings_english.ts`, `src/localisation/UI_strings_deutsch.ts`, and `src/localisation/UI_strings_espanol.ts`: `backup_restore.backup_explanation` and the paragraph of `backup_restore.confirm_overwrite` after the question, as in Design, Interface texts.
   - Gate: `tsc` passes in `src/`, because every implementer and every caller of `to_user` and `render_entries_to_user` changes in this step, and the other changes are comments and string values.

## Documentation

The main model writes these statements after the tests pass. `documentation/misc/` is not edited.

- `documentation/INDEX.md`
  - experience/ — the user-facing journey
  - onboarding/
  - platform/ — the technical substrate
- `documentation/onboarding/onboarding.md`
  - New-user onboarding (the title and the introduction)
  - The steps
  - Resume
- `documentation/onboarding/meet_otis.md`
  - The meeting
  - The close
  - The meeting runs in one go
- `documentation/experience/application_flow.md`
  - Application flow, pages, and navigation (the introduction)
  - The whole journey
  - Pages and the router
  - Fixed actions and inline controls
  - Turn lifecycle
- `documentation/platform/data_and_storage.md`
  - localStorage and sessionStorage
  - IndexedDB
  - Schema versions and breaking changes
  - The storage seam
  - Unreadable stored data
  - Data model
  - Backup and restore
  - What the backup holds
  - Restore
- `documentation/platform/internationalisation.md`
  - Instructions stay English
  - Locale-first onboarding
  - Locale notes
- `documentation/otis/ruse_generator.md`
  - Renderings
- `documentation/otis/resolve_and_assemble.md`
  - Resolve
  - Assemble
  - Replay
- `documentation/otis/notebook.md`
  - Person information
- `documentation/otis/realms/realms.md`
  - The online realm — the one realm that carries tools
- `documentation/Otis_Manual.md`
  - Introduction
  - Overview
  - First startup
  - Onboarding
  - Starting a conversation
  - Waiting for the reply
  - Leaving and returning
  - Thinking visuals
  - Configuration, with its section Users deleted
  - Appearance
  - Technical Configuration
  - Backup
  - Restore
  - Diagnostics log
  - When something fails
  - Glossary
- `documentation/Otis_Manual_writing_guidelines.md`
  - Otis Manual — writing guidelines (the introduction)
  - Audience and register
  - What the manual covers
  - Typography and markup
- `documentation/experience/custom_styles_plan.md`
  - Custom styles (the introduction)
  - The store and the cache
  - The controller and the world binding
- `documentation/experience/conversation_history.md`
  - Decisions judged in the browser
- `documentation/experience/cloud_worlds_consolidation.md`
  - Cloud worlds — the shared architecture (the introduction)
- `documentation/experience/interaction_loop.md`
  - The interaction loop (the introduction)
  - The human initiates
  - The conversation
  - Ruse rounds
  - Escape hatches
- `documentation/experience/thinking_time.md`
  - Thinking time — the deferred reveal and the thinking visuals (the introduction)
  - The deferred reveal
  - The thinking visuals
  - The ambient readiness cue
- `documentation/experience/thinking_visuals.md`
  - Thinking visuals — worlds, the shelf, and the earned intents (the introduction)
  - Glossary
  - The shelf
  - In-visual tuning
  - Custom styles
- `documentation/experience/visuals_nomenclature.md`
  - Driver
- `documentation/platform/model_providers.md`
  - Models
  - Configuration
  - Caching
  - Server-side online tools
  - Documents intake (planned)
- `documentation/platform/technology.md`
  - Markdown rendering
  - The manual document
- `documentation/prose/Philosophy.md`
  - The thesis
  - Design principles
  - Latency reframed as a feature
- `documentation/prose/Why_is_Otis.md`
  - The core stance: spoiler-free honest co-thinker
  - Transparent, defined by salience, not by traits
  - Warmth as respect, not performance
  - The win is the user thinking better when Otis isn't there (the heading)
  - Where the persona lives, and how it's held
  - The evidence
  - Self-similarity — the same move, all the way down

The word "user" stays where it names the message role of the Anthropic API, for example "the new user message" in `documentation/otis/prompt_composition.md` and `user_prompt` in `documentation/platform/data_and_storage.md`, and where it names the project's owner, for example in `documentation/platform/model_refusals.md` and in Place in the repository of `documentation/Otis_Manual_writing_guidelines.md`.

## Asserted behaviours

Shorthands, used by the items below:

- Every behaviour runs on a fresh `fake-indexeddb` factory, an empty localStorage, and an empty sessionStorage, with the English catalog selected, unless it names stored records or entries.
- "The API key stored": localStorage holds `otis_dio_anthropic_api_key` as `"sk-ant-test"`.
- "The flag set": localStorage holds `otis_dio_onboarding_completion_flag` as `"true"`.
- "An old roster stored": localStorage holds `otis_dio_users` as `[{"user_id":"u1","username":"Ada"}]` and `otis_dio_current_user_id` as `"u1"`.
- "The technical configuration keys stored": localStorage holds `otis_dio_anthropic_api_key` as `"sk-ant-test"`, `otis_dio_API_key_removal_flag` as `"true"`, `otis_dio_cache_enabled` as `"true"`, `otis_dio_cache_TTL` as `"5m"`, `otis_dio_otis_model` as `"x"`, `otis_dio_otis_reasoning_effort` as `"x"`, and `otis_dio_model_selection_revealed` as `"true"`.
- "The check answers `<value>`": `is_any_trace_stored` (`src/backup/trace_check.ts`) is mocked to resolve to `<value>`. "The check held open": it is mocked to return a promise the test resolves later. "The check fails": it is mocked to reject with `new Error("x")`.
- "The mocked `run_otis_turn`": a mock of `src/otis/run_otis_turn.ts` whose `run_otis_turn` answers `{ status: "reply_ready", reply_text: "r", entries: [], messages: [{ role: "assistant", content: [{ type: "text", text: "r" }] }], message_id: "m1" }`.
- "A wrapped meeting": the record `{ meeting_kind: "meet_otis", wrapped: true, created_at: "2026-01-01T00:00:00.000Z", turns: [{ turn_id: "t1", user_message: "hi", wraps: true, created_at: "2026-01-01T00:00:00.000Z", messages: [], message_id: null }] }`, stored with `put_record` and `validate_stored_meeting`.
- "The person information `<text>` stored": `write_person_information(<text>)`. "The notebook page `A` stored": `write_notebook_page("A", "1")`.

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
- With the API key stored and an old roster stored, `determine_initial_route()` answers `{ name: "onboarding", step: "language" }`.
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
- After that click, localStorage holds no key `otis_dio_users` and sessionStorage holds no key.
- On the appearance step, a click on the forward step calls `navigate` once, with `{ name: "onboarding", step: "visual_representation" }`.

### Meet Otis

- With a wrapped meeting stored, the meet-Otis step shows its forward step `Continue` with `hidden` `false`.
- With no meeting stored, the meet-Otis step shows its forward step `Continue` with `hidden` `true`.
- With no meeting stored and an empty localStorage, the meet-Otis step shows a `textarea` inside a composer whose `hidden` is `false`.
- With a wrapped meeting stored and `otis_dio_onboarding_resume_step` as `"meet_otis"`, a click on `Continue` stores `otis_dio_onboarding_completion_flag` as `"true"`.
- In the same case, the click removes `otis_dio_onboarding_resume_step`.
- In the same case, the click calls `navigate` once, with `{ name: "home" }`.
- With `otis_dio_visual_representation` holding the id of an entry of `visual_representations` whose scenes resolve, the scene image's `alt` is "Otis sits beside you, taking in who you are as you first meet.".

### The fixed actions on the Technical configuration page

- With an empty localStorage, `mount_route_fixed_actions({ name: "technical_config" }, navigate)` leaves the slot `top_left` without a button.
- In the same case, the slot `top_right` holds no button.
- With the flag set, `mount_route_fixed_actions({ name: "technical_config" }, navigate)` places one button labelled "Home" in the slot `top_left`.
- In the same case, the slot `top_right` holds one button labelled "Configuration".
- With the flag set and `otis_dio_onboarding_resume_step` as `"meet_otis"`, the slot `top_left` holds one button labelled "Home".
- With `otis_dio_onboarding_completion_flag` as `"yes"`, the slot `top_left` holds no button.
- With an old roster stored and no flag, the slot `top_left` holds no button.

### The trace check

- With an empty localStorage and a fresh database, `is_any_trace_stored()` resolves to `false`.
- With the technical configuration keys stored, `is_any_trace_stored()` resolves to `false`.
- With `otis_dio_logging_enabled` as `"true"` and `otis_dio_thinking_visuals_gallery/settings/x` as `"{}"` stored, `is_any_trace_stored()` resolves to `false`.
- With `otis_dio_language` as `"en"` stored, `is_any_trace_stored()` resolves to `true`.
- With the flag set, `is_any_trace_stored()` resolves to `true`.
- With `otis_dio_onboarding_resume_step` as `"appearance"` stored, `is_any_trace_stored()` resolves to `true`.
- With an old roster stored, `is_any_trace_stored()` resolves to `true`.
- With a wrapped meeting stored and an empty localStorage, `is_any_trace_stored()` resolves to `true`.
- With the person information `""` stored and an empty localStorage, `is_any_trace_stored()` resolves to `true`.
- With a localStorage key `otis_x` that lacks the storage prefix stored, `is_any_trace_stored()` resolves to `false`.

### The Technical configuration page

- When the check answers `false`, the page holds an `h2` with the text "Restore a backup" followed by the restore control's button "Restore from a backup file…".
- When the check answers `true`, the page holds no `h2` with the text "Restore a backup".
- When the check fails, the page holds no `h2` with the text "Restore a backup".
- When the check fails, the page holds the `textarea` `#anthropic_api_key_input`.
- When the check answers `false`, `document.activeElement` is `#anthropic_api_key_input` once the page is shown.
- When the check fails, `document.activeElement` is `#anthropic_api_key_input` once the page is shown.
- While the check is held open, the mount point holds no element.
- When the check held open resolves to `false`, the mount point holds, in this order, the `h1` "Technical Configuration", the `h2` "Anthropic API Key", `#anthropic_api_key_input`, the button "Test", a `p`, the `h2` "Caching", a `label`, a `section`, the `h2` "Restore a backup", and the restore control.
- When `mount_point.replaceChildren()` runs while the check is held open and the check then resolves to `false`, the mount point holds no element.
- With an old roster stored, when the check answers `false`, the page holds the `h2` "Restore a backup".

### Boot

- Importing `src/main.ts` with a document that holds `<div id="app">`, the API key stored, and `otis_dio_users` as `"not json"` shows no heading "Stored data could not be read".
- In the same case, the mount point shows one button per entry of `locale_options`, the language step.

### The guards

- With an empty localStorage apart from the API key, `render_home_page(mount_point, navigate)` never calls `navigate`, and once its reads have answered, the mount point holds the `h1` "Otis".
- With an empty localStorage apart from the API key, `render_conversation_start_page(mount_point, navigate)` never calls `navigate`, and once `earned_intents_to_show` has answered, the mount point holds the `h1` "Start a new conversation".
- With an empty localStorage apart from the API key, `render_appearance_page(mount_point, navigate)` never calls `navigate`, and the mount point holds the `h1` "Appearance".
- The Appearance page holds no element `#username_input` and no `h2` with the text "Username".
- With the mocked `run_otis_turn`, the API key stored, an empty localStorage otherwise, and conversation `"c1"` stored as `{ conversation_id: "c1", intent_id: "learn_about", created_at: "2026-01-01T00:00:00.000Z", conversation_opening: { role: "user", content: "opening" }, turns: [] }`, `start_conversation_turn({ api_key: "sk-ant-test", conversation_id: "c1", intent: <the intent "learn_about">, user_prompt: "hi" })` registers a result that resolves to `{ kind: "reply_ready" }`.
- On Conversation start with the API key stored and no roster, a click on an intent button, the text "hi" in the prompt box, and a click on Send call `navigate` once, with `{ name: "conversation" }`.
- With the person information `"P"` stored, the notebook page `A` stored, and an empty localStorage, `build_recall_context()` resolves to `{ person_information: "P", notebook_page_titles: ["A"] }`.
- With an empty localStorage, `has_any_conversation(async () => 2)` resolves to `true`.
- With an empty localStorage, `has_any_conversation(async () => 0)` resolves to `false`.
- With the person information `"P"` stored and an empty localStorage, `read_listener_taste()` resolves to `"P"`.
- With an empty localStorage and a fresh database, `list_conversations`, reached through the console registration of `install_conversation_history_console_helper`, logs "No conversations stored yet." and never logs "No current user.".

### The Configuration page and the routes

- `render_config_hub_page` renders, in this order, the buttons "Appearance", "Technical Configuration", "Backup and restore", "Re-read the intro", the link "Manual", and the button "Diagnostics log".
- `render_config_hub_page` renders no element with the text "Users".
- `mount_route_fixed_actions({ name: "appearance" }, navigate)` places one button labelled "Home" in the slot `top_left` and one labelled "Configuration" in the slot `top_right`, with an empty localStorage.

### The storage seam

- With sessionStorage holding `otis_dio_x` as `"s"` and localStorage holding no such key, `read_string_entry({ key: "otis_dio_x" })` answers `null`.
- After `write_string_entry({ key: "otis_dio_x", value: "v" })`, `localStorage.getItem("otis_dio_x")` answers `"v"` and `sessionStorage.getItem("otis_dio_x")` answers `null`.
- After `remove_entry({ key: "otis_dio_x" })` on localStorage holding `otis_dio_x`, `localStorage.getItem("otis_dio_x")` answers `null`.
- No file under `src/` outside `src/dev/lab/` contains the text `sessionStorage`.

### The Backup

- `assert_archived_state_valid({ local_storage: { otis_dio_users: "not json" }, object_stores: {} })` does not throw.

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
- None of the three catalogs has the key `users`, the key `create_user`, the key `users` inside `config_hub`, or the key `name_heading` inside `appearance`.
- `read_otis_manual_tool.description` starts with "Read the manual for this app — the manual the person can open for themselves." and does not contain "end-user".

### The renames and the deleted files

- With a ruse entry whose `result` is `{ outcome: "ok", record: { faulty_statement: "F" } }`, `ruse_generator_entry_renderer.to_person(entry)` answers `"F"`.
- `render_entries_to_person([<that entry with tool_name set to ruse_generator_tool_name>])` answers `["F"]`.
- None of the files `src/storage/user_store.ts`, `src/storage/user_deletion.ts`, `src/pages/users_page.ts`, `src/styles/users.css`, `src/pages/onboarding/name_step.ts`, and `src/pages/user_appearance_page.ts` exists.
- `src/pages/appearance_page.ts` exports `render_appearance_page`.
- No file under `src/` outside `src/dev/lab/` contains a match of any of the regular expressions `current_user`, `onboarding_user`, `Stored_user`, `users_storage_key`, `render_user_appearance_page`, `render_users_page`, `\bto_user\b`, `render_entries_to_user`, `Browser_storage_area`, `select_storage_area`, `assert_user_records_readable`, and `build_username_control`.
- No file under `src/` outside `src/dev/lab/` contains the text "end-user", "user-tunable", "user-selectable", "user band", or "user settings".

## Out of scope

- The other steps of the milestone `Milestones/one_install_one_person.milestone.md`. This plan does not plan them and does not remove code they own.
- "The storage prefix" is built. Every storage key and database name carries `otis_dio_`.
- "One entry per stored value" is built. It left the deletion of the readability check at boot to this step.
- "The database without users" is built. It left the guards that act on the absence of a current user, and `current_user_id`, to this step.
- "Test reconciliation" is open. It restores green and re-asserts the behaviour of every step of the milestone. The Asserted behaviours above cover this step only.
- The Out of scope items of the milestone: `Otis_Recommendations.md`; the order of pages at first startup; the whitelist of unvaulted values in `Tasks/Notes/data_vaulting_map.md`; the version numbers `database_version`, `log_database_version`, and `backup_format_version`; and the persona prose under `otis/`.
- `Milestones/one_install_one_person.milestone.md` and `Status.md`, which the main model updates at the close.
