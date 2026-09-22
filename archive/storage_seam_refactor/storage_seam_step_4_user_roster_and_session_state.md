# Storage seam, Step 4 — the user roster and the session state

Step 4 moves the two localStorage stores onto the seam built in Step 1. `src/storage/user_store.ts` gains the constructing validator for `Stored_user` and a roster validator beside it, `read_all_users` runs through the seam's JSON read, and `append_new_user`, `update_user_by_id`, `delete_user_record`, and `delete_unnamed_user_records` each run through the seam's JSON mutate; the current-user pointer and the per-tab onboarding pointer run through the seam's string operations. `src/storage/session_state_store.ts` gains the constructing validator for `Stored_session_state`, `read_session_state` runs through the JSON read, `update_current_session_state` runs through the JSON mutate with the `remove` answer when the state is empty after the change, and `delete_session_state` runs through the seam's entry removal. Both modules lose every raw storage call, so neither names `localStorage`, `sessionStorage`, nor an `as Stored_` cast afterwards. The step closes H4: an unparseable session-state entry no longer reads as an empty object and no longer has a substitute written back over it, from the read or from the mutate. It closes L1: `expert_world_ids` and `watch_time_by_world` are guaranteed present by the validator, so the `??` that substituted an empty container for a missing field goes and the `?.` that stands for "no current user" becomes an explicit null check. Every export keeps its name and its signature, so no consumer of either module changes. The boundary test's allowlist loses both modules.

Register: plain, precise engineering English. No line numbers anywhere in this plan; refer to files, functions, sections, and concepts by name.

## Decisions already made

### From `Tasks/storage_seam.md` — binding, not open to this plan or its reviewer

The step section, copied from the master plan:

> ### Step 4 — The user roster and the session state
> The localStorage part.
> - `src/storage/user_store.ts`: the validator for `Stored_user`, every field required as the interface declares; `read_all_users` through the JSON read with a per-element validator; `write_all_users`, `update_user_by_id`, `append_new_user`, `delete_user_record`, and `delete_unnamed_user_records` through the JSON mutate. `read_expert_world_ids` and `read_watch_time_by_world` lose the `??` on the field; the `?.` for "no current user" stays. `update_user_by_id` on an id that is not in the roster reports `unchanged` and its callers keep ignoring that, as today; that path is M2's and out of scope. The current-user pointer and the onboarding pointer go through the string operations. `assert_user_records_readable` stays as the boot check.
> - `src/storage/session_state_store.ts`: the validator for `Stored_session_state`, four optional fields; `read_session_state` through the JSON read; `update_current_session_state` through the JSON mutate with the `remove` answer when the state is empty after the change.
> - The allowlist loses both modules.
> Closes H4 and L1. Gate: `tsc` clean; the touched test files green, including the initial-route tests.

The two findings the step closes, copied from the master plan's "The open findings":

> - H4 — `read_session_state` in `src/storage/session_state_store.ts` returns an empty object on an unparseable value. `update_current_session_state` writes the mutated substitute back, or removes the whole key when the substitute ends up empty. `save_turn_draft` narrows the state to the draft; `clear_turn_draft` deletes the whole key. Step 4.
> - L1 — `read_expert_world_ids` and `read_watch_time_by_world` in `src/storage/user_store.ts` substitute an empty container for a missing field, and `write_expert_world_membership` and `add_watch_time` write that container back over the field. Step 4.

The decisions from the master plan that this step rests on:

- The halt rule. A read that fails raises and names what could not be read. Nothing is written or deleted on that path. No migration, no repair, no fallback value.
- Absent is a value, unreadable is an error. A missing key reads as `null` or as an empty list. An unparseable value, a value that fails its validator, or a key that cannot be used raises. No three-state result type.
- One unreadable record fails the whole read. `read_all_users` returns every user record validated, or raises. A partial roster is a substitute and is forbidden.
- The halt is application-wide, mid-session as at boot. The seam reports to the handler registered at boot and then throws. A caller that catches the error cannot undo the halt.
- Validators are hand-written, shallow, and constructing. Each `Stored_*` type gets one validator beside its interface, in its store module, built field by field from the blocks in `src/storage/seam/record_validation.ts`, so a field added to the interface fails `tsc` inside the validator.
- Validation runs on every read and on every write, inside the seam, with the same function.
- Keys are validated and never passed bare.
- A write that may skip reports its outcome: `written`, `created`, `absent`, `unchanged`. The change callback reports whether it changed the value, and for a JSON entry it may also answer `remove`.
- Never catch a `Storage_failure` to continue. The only catch sites that may see one are the five listed under "The halt" in the master plan, and they are not changed.
- Error text is English and never translated. No catalog work.
- The storage shape is frozen. No key, no persisted field, no store changes. The database version stays at one.
- The boundary is strict and checked by `tests/storage/seam_boundary.test.ts`, whose allowlist shrinks by every step and never grows.
- Step 7 owns every change under `documentation/`. `Status.md` and `documentation/roadmap_and_milestones.md` are the session model's, never an agent's.
- M2 — the boot sweep deleting an unnamed record while a second tab is mid-onboarding — is a lifecycle defect, is not closed by this work, and is out of scope here.

Two further points are binding here in the same way, settled by the session model for this step:

- The seam is finished and is used as it stands. `src/storage/seam/storage_failure.ts`, `src/storage/seam/record_validation.ts`, and `src/storage/seam/local_storage_seam.ts` are not changed by this step. Where the seam cannot express something this step needs, the store works around it and the point is recorded under "Risks and open points" rather than planned as a seam change.
- The pipeline for this step is split. A Sonnet implementer changes the source only and never opens `tests/`; its gate is `tsc` clean. A Sonnet test agent afterwards writes and updates the tests from the Tests section below and from the new code. The Tests section is therefore the test agent's whole specification.

### Chosen by this plan — open to the reviewer

Each of these is mine, not the master plan's.

1. The validators are named `validate_stored_user` and `validate_stored_session_state`, following the convention Step 2 set and Step 3 kept: `validate_` plus the validated interface name lower-cased. Both are exported, because Step 6 imports every store's validator into `src/backup/restore_backup.ts`.
2. A third exported validator, `validate_stored_user_roster`, carries the array the roster entry holds. Reason: the seam's `read_JSON_entry` and `mutate_JSON_entry` each take one validator for the whole entry value, and the whole value of `thinking_machines.users` is an array of user records, not one record; the master plan's "the JSON read with a per-element validator" is composed as the roster validator wrapping the per-user validator. It is exported because it, and not `validate_stored_user`, is the validator Step 6 needs for that archived entry. There is no `Stored_user_roster` interface, so the name follows the master plan's own word for the entry rather than the interface convention.
3. `user_id` is checked with `expect_non_empty_string`, `username` with `expect_string`. Reason: `user_id` is the key of the `notebooks`, `person_information`, and `meetings` stores and the index key of `conversations`, `conversation_categories`, and `custom_styles`, so an empty value is an unusable key; `username` holds the empty string for the whole of an onboarding record's life, which is exactly what `read_named_users` and `delete_unnamed_user_records` select on, so a non-empty check would halt the application on a legitimate value.
4. The seven `string | null` fields go through one module-level expectation, `const expect_string_or_null = expectation_allowing_null(expect_string)`. Reason: the composition is identical for `language`, `theme`, `visual_representation`, `reading_font`, `code_font`, `font_size`, and `blank_screen_color`, and naming it once keeps the validator one field per line. A stored `null` survives as an own property holding `null`, which is what every caller of `read_current_user` reads through `?? default` today.
5. `expert_world_ids` is checked as an array whose every element is a non-empty string, and `watch_time_by_world` as an object whose every value is a number. Reason: a container-only check would let a drifted element through — `create_world_panels` in `src/thinking_visuals/panels/world_panels.ts` compares the ids for identity, so an empty id is an entry no code path can produce or remove, and `accumulate_watch_time` in this module computes `(totals[world_id] ?? 0) + milliseconds`, so a string value would persist as a concatenation and the earned-clouds threshold in `src/otis/dynamic_intents.ts` would be computed from it.
6. `Stored_user` needs neither `expect_one_of` nor the absent-optional spread pattern. Reason: it declares no literal-union field and no optional field, so every field is constructed unconditionally and the pattern that keeps an absent optional field absent has nothing to apply to.
7. `unreadable_user_records_error` and its message are deleted, and the two-line comment above `read_all_users` is deleted with them. Reason: the first line states the absent-versus-unreadable rule, which the seam now states once for every entry; the second line states that every writer reads through `read_all_users`, which stops being true in this step — the writers read through `mutate_JSON_entry`, which validates the entry itself before it runs the change. A comment that describes a mechanism the code no longer has is worse than no comment.
8. `write_all_users` is deleted rather than moved. Reason: all four of its callers become `mutate_JSON_entry` calls, which leaves it without one; `noUnusedLocals` is on in `tsconfig.json`, so keeping an uncalled module-private function would fail `tsc`. See the mismatch noted under "Risks and open points".
9. `append_new_user` passes `create: () => []` to the mutate; `update_user_by_id`, `delete_user_record`, and `delete_unnamed_user_records` pass no `create`. Reason: appending to an absent roster is the fresh-install path and must succeed, while updating or deleting inside an absent roster has nothing to act on and reports `absent` without writing.
10. `delete_unnamed_user_records` on an absent roster key reports `absent` and leaves the key absent, where today it stores the string `[]` under it. Reason: `src/main.ts` calls it at every boot, so today's behaviour materialises an entry on every fresh install whose content means exactly what its absence means; the master plan's "Absent is a value" decision says the two are the same state, and the backup sweep agrees — `read_backed_up_local_storage` in `src/backup/persistence_sweep.ts` enumerates the keys that exist, so an absent roster is simply not in the archive, and after a restore `read_all_users` reads the same empty roster from the same absence. Nothing in the application reads the raw entry.
11. A private helper `remove_users` carries the filtering deletion for `delete_user_record` and `delete_unnamed_user_records`. Reason: both must edit the array the seam handed them in place, because that same array is the object the seam re-validates and serialises, and both must answer `unchanged` when the filter removed nothing; written twice the in-place rule would be restated twice.
12. `read_expert_world_ids` and `read_watch_time_by_world` are rewritten as an explicit null check on the user rather than an optional chain. Reason: the master plan drops the `??` and keeps the `?.`, but `read_effective_current_user()?.expert_world_ids` is `string[] | undefined`, so keeping the chain without the `??` would widen both return types and break every caller; an explicit check keeps the declared return types `string[]` and `Record<string, number>` and makes the empty container visibly mean "no current user" and nothing else.
13. `Stored_session_state` is exported alongside its validator. Reason: `validate_stored_session_state` is exported and its type names the interface, and Step 6 binds the validator to a typed archived value in `src/backup/restore_backup.ts`. Nothing outside the store needs the interface today, and exporting it changes no existing name.
14. In `Stored_session_state`, `active_conversation_id` and `onboarding_resume_step` are checked with `expect_optional_non_empty_string`, `turn_draft` with `expect_optional_string`, and `folded_category_ids` as an optional array whose every element is a non-empty string. Reason: `active_conversation_id` is handed to `read_conversation_by_id`, which the seam requires to be a usable key, and each entry of `folded_category_ids` is a `conversation_categories` key; `onboarding_resume_step` is matched against the resumable step list in `src/initial_route.ts`, where the empty string is not a step; `turn_draft` is free text with no key role, and an empty draft is harmless because `create_prompt_box` in `src/pages/prompt_box.ts` assigns it only when it is truthy.
15. `onboarding_resume_step` is not checked with `expect_one_of`. Reason: the interface declares it `string`, and the literal list lives in `Onboarding_step` in `src/app_router.ts`; importing the router into a store module to reach it would invert the layering for a field whose only reader already narrows it through `is_resumable_onboarding_step`.
16. The session-state validator uses the absent-optional spread pattern for all four fields, and carries the reasoning once as a comment at the construction site, as Step 3's plan set out.
17. `update_current_session_state` keeps its parameter as `(state: Stored_session_state) => void`, and the wrapper decides the seam's answer. Reason: seven exported functions pass a mutator to it, and none of them changes; the answer is derived once in the wrapper instead of being threaded through all seven.
18. The wrapper's answer is `remove` when the state holds no field after the change, and otherwise `changed` or `unchanged` decided by comparing the entry's serialisation before and after the change. Reason: the change works in place on the object the seam will serialise, so the serialisation is the only thing that distinguishes a real change from a rewrite of what is already stored; answering `unchanged` is what the seam's contract asks for and it keeps a no-op call from writing.
19. The session-state mutate passes no `create`. On the `absent` outcome the wrapper builds an empty state, runs the change on it, and writes it through `write_JSON_entry` only when the change put a field in it. Reason: `mutate_JSON_entry` writes whatever its `create` built and ignores the change's answer on that path, so `create` would plant an entry holding an empty object every time a clearing call ran for a user with no session state — `clear_turn_draft` runs on every blank autosave in `autosave_draft`, and the Home fixed action runs `clear_active_conversation_pointer` and then `clear_turn_draft` back to back. The seam never calls the change on the `absent` path, so the change still runs exactly once in every branch.
20. The `?? null` in `read_active_conversation_pointer`, `read_onboarding_resume_step`, and `read_turn_draft`, and the `?? []` in `read_folded_category_ids`, all stay. Reason: these four fields are declared optional, so their absence is the field's own meaning and the fallback expresses the interface; this is the opposite case to L1, where `expert_world_ids` and `watch_time_by_world` are declared required and the fallback masked a drift.

## Constraints for every agent

Copied verbatim from `Tasks/storage_seam.md`.

- Reason from the code, from `documentation/` (start at `documentation/INDEX.md`), and from `Tasks/storage_seam.md`. Read `tests/` only to keep and extend the tests. `data_loss_prevention_analysis.md` and `data_loss_prevention_the_real_fix.md` are not consulted.
- Naming: `loose_snake_case` for files and identifiers, `Loose_snake_head_case` for classes; standard abbreviations keep their casing (`UI`, `API`, `DB`); full English words, no abbreviations like `img` or `ctx`. Existing names are never changed.
- Comments explain why and how, never what; no doc comment that restates a name; no history, no dates, no values.
- Prose in docs is never hard-wrapped; one paragraph is one line.
- No `aria` attributes.
- The storage shape never changes: no store, index, key path, key, or persisted field. The database version constant is never changed.
- No new dependency of any kind. `fake-indexeddb` is already installed as a dev dependency; no agent installs anything.
- Never catch a `Storage_failure` to continue. The only catch sites that may see one are the five listed under "The halt", and they are not changed.
- Error text is English and never translated. No catalog work.
- Migration is irrelevant; this is pre-alpha and the state is cleared before testing.
- No git, ever: no `git` or `gh` command of any kind, no worktrees, no stash, no log.
- No servers: no `dev`, `preview`, or `launch`. `npx tsc` and targeted `npx vitest run <file>` only, never both at once, never the full suite.
- No memories, no writes outside this repository, no writes into any temp folder.
- Ignore `chrome_user_profile`, `dist`, `node_modules`, `archive`.
- Under memory pressure (`tsc` reports out of memory, many tests crash at once with no assertion behind them): stop and report; do not retry.
- Every claim in the report names the file and the function it comes from, so it can be verified against the code.

## Precise plan

### Files

New files: none. Every change is to an existing file.

Changed files:

- `src/storage/user_store.ts` — the two validators, the roster read and the four roster writers through the seam, the two pointers through the string operations, the two container readers, the import list; `unreadable_user_records_error` and `write_all_users` removed.
- `src/storage/session_state_store.ts` — the validator, the read through the seam, the mutate with the `remove` answer and the explicit creation branch, `delete_session_state` through the seam, the import list, the interface exported.
- `tests/storage/user_store.test.ts` — the halt-handler arrangement and the corruption cases.
- `tests/storage/session_state_store.test.ts` — the halt-handler arrangement and the corruption cases.
- `tests/storage/seam_boundary.test.ts` — two allowlist entries and their comment line removed, the header count updated.

Deliberately not changed:

- The storage shape. `thinking_machines.users` keeps holding the array of user records with the thirteen fields `Stored_user` declares; `thinking_machines.current_user_id` and `thinking_machines.onboarding_user_id` keep holding a bare id, the second in sessionStorage; `thinking_machines.session_state.<user_id>` keeps holding an object with the four optional fields. No key, no prefix, and no persisted field changes. The database version constant in `src/storage/indexed_db.ts` stays at one.
- `src/storage/seam/storage_failure.ts`, `src/storage/seam/record_validation.ts`, `src/storage/seam/local_storage_seam.ts`, `src/storage/seam/database_seam.ts` — all four untouched. This step uses `read_JSON_entry`, `write_JSON_entry`, `mutate_JSON_entry`, `read_string_entry`, `write_string_entry`, and `remove_entry` as they stand, and the validation blocks `expect_array`, `expect_boolean`, `expect_non_empty_string`, `expect_number`, `expect_object`, `expect_optional_array`, `expect_optional_non_empty_string`, `expect_optional_string`, `expect_string`, `expectation_allowing_null`, and `join_field_path`. `expect_one_of`, added in Step 3, is not needed here. No new block is added; see Risks for the one place where the seam's shape steers the store's code.
- `src/storage/indexed_db.ts` — untouched. Neither module touches IndexedDB.
- Every other store module: `conversation_store.ts`, `conversation_category_store.ts`, `custom_style_store.ts`, `meeting_store.ts`, `notebook_store.ts`, `person_information_store.ts`, `technical_config_storage.ts`, `tool_result_store.ts`, `usage_records_store.ts`, `user_database_deletion.ts`. No validator is written for any of them here. `src/storage/conversation_store.ts` imports `read_active_conversation_pointer`, whose name, signature, and return type are unchanged, so it needs no change and stays on the allowlist under the Step 5 group.
- `src/storage/user_deletion.ts` — unchanged. `delete_user` calls `delete_session_state`, `read_current_user_id`, `delete_user_record`, `read_named_users`, `set_current_user`, and `clear_current_user_id`, and every one of them keeps its name, its parameters, and its return type. Its ordering is unaffected: `delete_session_state` removes the entry without reading it, so a damaged session-state entry for the user being deleted does not stop the deletion.
- Every consumer of `src/storage/user_store.ts`: `src/main.ts`, `src/initial_route.ts`, `src/pages/prompt_box.ts`, `src/pages/home_page.ts`, `src/pages/users_page.ts`, `src/pages/user_appearance_page.ts`, `src/pages/appearance_controls.ts`, `src/pages/technical_config_page.ts`, `src/pages/conversation_page.ts`, `src/pages/conversation_start_page.ts`, `src/pages/onboarding/language_step.ts`, `src/pages/onboarding/name_step.ts`, `src/pages/onboarding/visual_representation_step.ts`, `src/pages/onboarding/meet_otis_step.ts`, `src/ui/fixed_actions.ts`, `src/ui/column_width.ts`, `src/theme/theme_application.ts`, `src/fonts/font_application.ts`, `src/localisation/current_UI_strings.ts`, `src/visual_representation/visual_representation_scene_image.ts`, `src/thinking_visuals/thinking_visual_content.ts`, `src/thinking_visuals/custom_style_user.ts`, `src/thinking_visuals/panels/world_panels.ts`, `src/thinking_visuals/visuals/blank_screen.ts`, `src/otis/otis_user_context.ts`, `src/otis/dynamic_intents.ts`, `src/otis/conversation_turn.ts`, `src/conversation_history/sort_conversation_flow.ts`, `src/dev/conversation_history_console_helper.ts`, `src/dev/notebook_dump_console_helper.ts`, `src/dev/meeting_dump_console_helper.ts`. None changes: every export they use keeps its name and its signature, and `Stored_user` stays exported for `src/pages/users_page.ts`, which imports it as a type. `create_world_panels` in `src/thinking_visuals/panels/world_panels.ts` calls `read_expert_world_ids().includes(config.world_id)` and `should_appear` in `src/otis/dynamic_intents.ts` reads `totals[world_id] ?? 0` off `read_watch_time_by_world()`; both still receive `string[]` and `Record<string, number>` after decision 12.
- Every consumer of `src/storage/session_state_store.ts`: `src/initial_route.ts`, `src/storage/conversation_store.ts`, `src/storage/user_deletion.ts`, `src/pages/prompt_box.ts`, `src/pages/home_page.ts`, `src/pages/conversation_session.ts`, `src/pages/onboarding/onboarding.ts`, `src/pages/onboarding/meet_otis_step.ts`, `src/ui/fixed_actions.ts`. None changes, for the same reason. There is no dynamic import of either module anywhere in `src/`; the only `import(` in the source is the `tocbot` type import in `src/manual/manual_page_script.ts`.
- The five catch sites named under "The halt" in the master plan: the `try` around `execute_pending_turn` in `handle_send` in `src/pages/prompt_box.ts`; the initial-load catch, the `submit_new_turn` catch, and the `run_pending_turn` catch in `src/pages/onboarding/meet_otis_step.ts`; the catch in `resume_unfinished_turn` in `src/pages/conversation_page.ts`. Confirmed below under "The catch sites". The narrow `try` that H2 added around `append_turn_to_conversation` in `handle_send` is not widened: it rethrows everything that is not a `Conversation_absent_error`.
- `src/main.ts` — unchanged. It installs the halt through `install_storage_failure_halt` before its `try`, calls `assert_user_records_readable` first inside it, and its `catch` already skips the second render when `storage_failure_notice_was_rendered()` is true. Confirmed below under "The boot path".
- `src/storage_failure_halt.ts`, `src/storage_failure_notice.ts`, `src/initial_route.ts` — unchanged.
- `src/backup/` — `persistence_sweep.ts` enumerates the prefixed localStorage keys at runtime and picks these entries up without naming them; `backup_archive.ts` stores each as its raw string. Step 6 touches `restore_backup.ts`, not this step.
- `src/diagnostics/` — the separate `thinking_machines_log` database and the `otis_logging_enabled` flag stay raw and permanently allowlisted.
- `src/dev/` — the reset helper, the dump helpers, and the gallery stay raw and permanently allowlisted.
- `package.json`, `vite.config.ts`, `tsconfig.json` — no dependency, no alias, no test configuration change.
- `documentation/` — Step 7 owns every documentation change. See Documentation below.
- `Status.md` and `documentation/roadmap_and_milestones.md` — the session model's, never an agent's.

### `src/storage/user_store.ts`

#### Imports

The module has no imports today and gains two:

```ts
import {
  mutate_JSON_entry,
  read_JSON_entry,
  read_string_entry,
  remove_entry,
  write_string_entry,
  type Entry_change_answer,
} from "./seam/local_storage_seam";
import {
  expect_array,
  expect_boolean,
  expect_non_empty_string,
  expect_number,
  expect_object,
  expect_string,
  expectation_allowing_null,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";
```

`Entry_change_answer` is imported because the private helper `remove_users` declares it as its return type; the four inline `change` callbacks are typed contextually and need nothing. After this step the module names no `localStorage`, no `sessionStorage`, and no `as Stored_` cast.

#### The three key constants and the interface

`users_storage_key`, `current_user_id_storage_key`, `onboarding_user_id_storage_key`, and the `Stored_user` interface keep their current text and shape and are not touched.

#### The validators

One module-level expectation carries the composition the seven nullable fields share, placed above the validator:

```ts
const expect_string_or_null = expectation_allowing_null(expect_string);
```

The per-user validator, in the constructing style, one field per line in the interface's own order:

```ts
export const validate_stored_user: Record_validator<Stored_user> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const expert_world_ids_path = join_field_path(field_path_prefix, "expert_world_ids");
  const watch_time_by_world_path = join_field_path(field_path_prefix, "watch_time_by_world");
  return {
    user_id: expect_non_empty_string(record.user_id, join_field_path(field_path_prefix, "user_id")),
    username: expect_string(record.username, join_field_path(field_path_prefix, "username")),
    language: expect_string_or_null(record.language, join_field_path(field_path_prefix, "language")),
    theme: expect_string_or_null(record.theme, join_field_path(field_path_prefix, "theme")),
    visual_representation: expect_string_or_null(
      record.visual_representation,
      join_field_path(field_path_prefix, "visual_representation"),
    ),
    reading_font: expect_string_or_null(record.reading_font, join_field_path(field_path_prefix, "reading_font")),
    code_font: expect_string_or_null(record.code_font, join_field_path(field_path_prefix, "code_font")),
    font_size: expect_string_or_null(record.font_size, join_field_path(field_path_prefix, "font_size")),
    expert_world_ids: expect_array(record.expert_world_ids, expert_world_ids_path).map((entry, index) =>
      expect_non_empty_string(entry, `${expert_world_ids_path}[${index}]`),
    ),
    watch_time_by_world: Object.fromEntries(
      Object.entries(expect_object(record.watch_time_by_world, watch_time_by_world_path)).map(
        ([world_id, milliseconds]): [string, number] => [
          world_id,
          expect_number(milliseconds, join_field_path(watch_time_by_world_path, world_id)),
        ],
      ),
    ),
    blank_screen_color: expect_string_or_null(
      record.blank_screen_color,
      join_field_path(field_path_prefix, "blank_screen_color"),
    ),
    wide_column: expect_boolean(record.wide_column, join_field_path(field_path_prefix, "wide_column")),
    prompt_box_maximized: expect_boolean(
      record.prompt_box_maximized,
      join_field_path(field_path_prefix, "prompt_box_maximized"),
    ),
  };
};
```

The tuple return type on the `watch_time_by_world` mapper is required: without it the mapped array widens to `(string | number)[][]`, `Object.fromEntries` falls to its `any` overload, and the field is assigned an `any` that `tsc` accepts without a check.

The roster validator wraps it, so a failure inside an element carries the element's position:

```ts
export const validate_stored_user_roster: Record_validator<Stored_user[]> = (value, field_path_prefix = "") =>
  expect_array(value, field_path_prefix === "" ? "record" : field_path_prefix).map((entry, index) =>
    validate_stored_user(entry, `${field_path_prefix}[${index}]`),
  );
```

With the empty prefix the seam passes, the element prefix is `[<index>]` and `join_field_path` turns it into `[<index>].<field>`. A roster whose second record has no `username` therefore raises a `Storage_failure` whose `location` is `the storage entry "thinking_machines.users", field "[1].username"`, and whose message reads `Stored data at the storage entry "thinking_machines.users", field "[1].username" could not be read: The field "[1].username" is not a string (received undefined). Nothing was written or deleted on this operation. The stored value has to be repaired or removed by hand.` A value that is not an array at all fails the outer `expect_array` and names `field "record"`.

#### `read_all_users` and the boot check

```ts
export function read_all_users(): Stored_user[] {
  return read_JSON_entry({ key: users_storage_key, validate: validate_stored_user_roster }) ?? [];
}
```

The `?? []` is the absent case and nothing else: `read_JSON_entry` returns `null` only when the key is not there, and raises on anything it cannot parse or validate. The two-line comment above the function goes, per decision 7, and no comment replaces it.

`assert_user_records_readable` keeps its body and its doc comment. It is still the boot check `src/main.ts` calls first.

`read_named_users`, `read_current_user`, `read_onboarding_user`, `read_effective_current_user`, `create_user`, `update_current_user`, `update_effective_current_user`, `begin_or_resume_onboarding_user`, `update_onboarding_user`, `promote_onboarding_user_to_current`, `write_expert_world_membership`, `accumulate_watch_time`, and `add_watch_time` keep their bodies unchanged, including the doc comment on `accumulate_watch_time`.

#### The two pointers

```ts
export function read_current_user_id(): string | null {
  return read_string_entry({ area: "local_storage", key: current_user_id_storage_key });
}

export function set_current_user(user_id: string): void {
  write_string_entry({ area: "local_storage", key: current_user_id_storage_key, value: user_id });
}

export function clear_current_user_id(): void {
  remove_entry({ area: "local_storage", key: current_user_id_storage_key });
}

export function read_onboarding_user_id(): string | null {
  return read_string_entry({ area: "session_storage", key: onboarding_user_id_storage_key });
}

export function clear_onboarding_user_id(): void {
  remove_entry({ area: "session_storage", key: onboarding_user_id_storage_key });
}
```

`create_onboarding_user` keeps its shape and writes the per-tab pointer through the same operation:

```ts
function create_onboarding_user(): Stored_user {
  const user = append_new_user("");
  write_string_entry({ area: "session_storage", key: onboarding_user_id_storage_key, value: user.user_id });
  return user;
}
```

Each of these positions stays where it is in the file; only the body changes.

#### The four roster writers

`append_new_user` keeps its name, its parameter, and its return value. It builds the same record it builds today, with the same thirteen fields in the same order, and appends it through the mutate:

```ts
function append_new_user(username: string): Stored_user {
  const user: Stored_user = {
    user_id: crypto.randomUUID(),
    username,
    language: null,
    theme: null,
    visual_representation: null,
    reading_font: null,
    code_font: null,
    font_size: null,
    expert_world_ids: [],
    watch_time_by_world: {},
    blank_screen_color: null,
    wide_column: false,
    prompt_box_maximized: false,
  };
  mutate_JSON_entry({
    key: users_storage_key,
    validate: validate_stored_user_roster,
    create: () => [],
    change: (users) => {
      users.push(user);
      return "changed";
    },
  });
  return user;
}
```

On a fresh install the key is absent, `create` returns the empty roster, the change appends, the seam validates the one record and writes; the outcome is `created`. On an existing roster the outcome is `written`. On a damaged roster the seam raises before the change runs and nothing is appended, which is the property the deleted comment used to promise.

`update_user_by_id`:

```ts
function update_user_by_id(user_id: string, changes: Partial<Omit<Stored_user, "user_id">>): void {
  mutate_JSON_entry({
    key: users_storage_key,
    validate: validate_stored_user_roster,
    change: (users) => {
      const index = users.findIndex((user) => user.user_id === user_id);
      if (index === -1) return "unchanged";
      users[index] = { ...users[index], ...changes };
      return "changed";
    },
  });
}
```

An id that is not in the roster answers `unchanged` and nothing is written; an absent roster key reports `absent` and nothing is written. All three callers — `update_current_user`, `update_effective_current_user`, and `update_onboarding_user` — return `void` and discard the outcome, exactly as today. That path is M2's and stays as it is.

The shared filtering helper, placed beside the two functions that use it:

```ts
// The array the seam hands the change callback is the array it validates and serialises afterwards, so a deletion edits it in place rather than handing back a new one.
function remove_users(users: Stored_user[], should_remove: (user: Stored_user) => boolean): Entry_change_answer {
  const kept = users.filter((user) => !should_remove(user));
  if (kept.length === users.length) return "unchanged";
  users.splice(0, users.length, ...kept);
  return "changed";
}
```

`delete_user_record` and `delete_unnamed_user_records`:

```ts
export function delete_user_record(user_id: string): void {
  mutate_JSON_entry({
    key: users_storage_key,
    validate: validate_stored_user_roster,
    change: (users) => remove_users(users, (user) => user.user_id === user_id),
  });
}

export function delete_unnamed_user_records(): void {
  mutate_JSON_entry({
    key: users_storage_key,
    validate: validate_stored_user_roster,
    change: (users) => remove_users(users, (user) => user.username === ""),
  });
}
```

`delete_user_record` on an id that is not in the roster answers `unchanged`; `delete_unnamed_user_records` with no unnamed record answers `unchanged`; either on an absent key reports `absent`. `delete_user` in `src/storage/user_deletion.ts` and the boot sweep in `src/main.ts` both discard the outcome, as today. `write_all_users` is deleted.

#### The two container readers

```ts
export function read_expert_world_ids(): string[] {
  const user = read_effective_current_user();
  return user === null ? [] : user.expert_world_ids;
}

export function read_watch_time_by_world(): Record<string, number> {
  const user = read_effective_current_user();
  return user === null ? {} : user.watch_time_by_world;
}
```

This is L1 closed. The empty container now means "no current user" and nothing else, because the validator guarantees both fields on every record that leaves the read. `write_expert_world_membership` and `add_watch_time` keep their bodies: with no current user the computed value is handed to `update_effective_current_user`, which finds no id and writes nothing, and the reference-equality check in `add_watch_time` still skips the write for a non-positive duration because `accumulate_watch_time` returns its argument unchanged in that case.

#### Comments in this file

The doc comment on `assert_user_records_readable` and the doc comment on `accumulate_watch_time` stay word for word. The two-line comment above `read_all_users` goes with the rule it described. One new comment is added, above `remove_users`, because the in-place requirement comes from the seam's contract and is not visible in the helper's own code. Nothing else gains a comment.

### `src/storage/session_state_store.ts`

#### Imports

```ts
import {
  mutate_JSON_entry,
  read_JSON_entry,
  remove_entry,
  write_JSON_entry,
} from "./seam/local_storage_seam";
import {
  expect_non_empty_string,
  expect_object,
  expect_optional_array,
  expect_optional_non_empty_string,
  expect_optional_string,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";
import { read_current_user_id } from "./user_store";
```

The import of `read_current_user_id` stays as it is. After this step the module names no `localStorage` and no `as Stored_` cast.

#### The prefix and the interface

`session_state_key_prefix` keeps its value and the comment above it about localStorage and the two synchronous reads, which explains a choice the code cannot show. `session_state_key` is unchanged. The interface gains `export` and keeps its four optional fields in their current order:

```ts
export interface Stored_session_state {
  active_conversation_id?: string;
  turn_draft?: string;
  onboarding_resume_step?: string;
  folded_category_ids?: string[];
}
```

#### The validator

```ts
export const validate_stored_session_state: Record_validator<Stored_session_state> = (
  value,
  field_path_prefix = "",
) => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const folded_category_ids_path = join_field_path(field_path_prefix, "folded_category_ids");
  const active_conversation_id = expect_optional_non_empty_string(
    record.active_conversation_id,
    join_field_path(field_path_prefix, "active_conversation_id"),
  );
  const turn_draft = expect_optional_string(record.turn_draft, join_field_path(field_path_prefix, "turn_draft"));
  const onboarding_resume_step = expect_optional_non_empty_string(
    record.onboarding_resume_step,
    join_field_path(field_path_prefix, "onboarding_resume_step"),
  );
  const folded_category_ids = expect_optional_array(record.folded_category_ids, folded_category_ids_path)?.map(
    (entry, index) => expect_non_empty_string(entry, `${folded_category_ids_path}[${index}]`),
  );
  return {
    // An optional field is added only when the stored value carries it: the seam's mutate persists the object this function builds, so a key written here holding undefined would become an own property of the stored value and would change the persisted shape on every write.
    ...(active_conversation_id === undefined ? {} : { active_conversation_id }),
    ...(turn_draft === undefined ? {} : { turn_draft }),
    ...(onboarding_resume_step === undefined ? {} : { onboarding_resume_step }),
    ...(folded_category_ids === undefined ? {} : { folded_category_ids }),
  };
};
```

The reasoning once in prose, for the reviewer: `mutate_JSON_entry` in `src/storage/seam/local_storage_seam.ts` parses the raw entry, validates it, runs the change on the validator's constructed value, re-validates that same object, and serialises it. The object that lands under the key is therefore the validator's construction. A validator that wrote `turn_draft: expect_optional_string(...)` unconditionally would give every state without a draft an own property `turn_draft` holding `undefined`; `JSON.stringify` drops such a property on the way out, so the damage would not show in the stored string, but `Object.keys(state).length` inside `update_current_session_state` would count it and the entry would never be removed when its last real field went. The rule "the field goes with the last of them", which `documentation/platform/data_and_storage.md` states for `folded_category_ids`, depends on the construction pattern.

A stored state whose `turn_draft` is a number raises a `Storage_failure` whose `location` is `the storage entry "thinking_machines.session_state.<user_id>", field "turn_draft"`. A stored state whose `folded_category_ids` holds a number at position one names `field "folded_category_ids[1]"`.

#### `read_session_state`

```ts
function read_session_state(user_id: string): Stored_session_state {
  return read_JSON_entry({ key: session_state_key(user_id), validate: validate_stored_session_state }) ?? {};
}
```

The `try`/`catch`, the `JSON.parse` cast, and the `typeof parsed === "object"` guard all go. This is the read half of H4.

The `if (!raw) return {}` also goes, and with it the treatment of the empty string as absence. `read_JSON_entry` returns `null` only for a `null` value and hands an empty string to `JSON.parse`, which throws, so an entry holding the empty string now raises a `Storage_failure`. That is the halt rule applied and not a regression: nothing writes an empty string to this key. `update_current_session_state` either removes the key or writes `JSON.stringify` of an object with at least one field, `write_JSON_entry` serialises the same way, and `replace_backed_up_local_storage` in `src/backup/persistence_sweep.ts` restores the strings the sweep captured from localStorage. An empty string can only arrive by hand, which is exactly the case the halt exists for.

#### `update_current_session_state`

```ts
function update_current_session_state(change: (state: Stored_session_state) => void): void {
  const user_id = read_current_user_id();
  if (!user_id) return;
  const key = session_state_key(user_id);
  const outcome = mutate_JSON_entry({
    key,
    validate: validate_stored_session_state,
    change: (state) => {
      const serialised_before_change = JSON.stringify(state);
      change(state);
      if (Object.keys(state).length === 0) return "remove";
      // The change works on the state in place, so the serialised value is the only thing that separates a real change from a rewrite of what is already stored.
      return JSON.stringify(state) === serialised_before_change ? "unchanged" : "changed";
    },
  });
  if (outcome !== "absent") return;
  // The seam writes whatever its create callback built, regardless of the change's answer, so the first entry for a user is written here instead: a clearing call for a user with no session state must leave the key absent rather than plant an empty object.
  const created_state: Stored_session_state = {};
  change(created_state);
  if (Object.keys(created_state).length === 0) return;
  write_JSON_entry({ key, value: created_state, validate: validate_stored_session_state });
}
```

The change runs exactly once on every path, because the seam returns `absent` without calling it when the key is missing and no `create` is given.

The three answers, stated per case:

- `remove` — the state holds no field after the change. The seam removes the key and reports `written`. This is the path `clear_active_conversation_pointer`, `clear_turn_draft`, `clear_onboarding_resume_step`, and `set_category_folded` with `folded` false take when the field they drop was the last one.
- `unchanged` — the state still holds a field and serialises to exactly what was stored. Nothing is written. `set_category_folded` on a category that was never folded takes this path when the entry exists and holds other fields: the filter removes nothing, nothing is pushed, and the field is either reassigned to an array of the same contents or was absent and stays absent.
- `changed` — the state still holds a field and serialises differently. The seam re-validates and writes.

`set_category_folded` on a category that was never folded, for a user with no session-state entry at all, takes neither: the mutate reports `absent`, the fallback builds an empty state, the change leaves it empty, and nothing is written. The key stays absent, as it is today.

The first `set_active_conversation_pointer` for a user takes the fallback branch and creates the entry holding that one field.

#### `delete_session_state`

```ts
// Takes the id explicitly, unlike every other function here, because the user whose state goes is not necessarily the current one.
export function delete_session_state(user_id: string): void {
  remove_entry({ area: "local_storage", key: session_state_key(user_id) });
}
```

The comment stays. The removal reads nothing, so a damaged entry is still deletable and `delete_user` in `src/storage/user_deletion.ts` cannot be blocked by one.

#### The eleven exported accessors

`read_active_conversation_pointer`, `set_active_conversation_pointer`, `clear_active_conversation_pointer`, `read_onboarding_resume_step`, `save_onboarding_resume_step`, `clear_onboarding_resume_step`, `read_turn_draft`, `save_turn_draft`, `clear_turn_draft`, `read_folded_category_ids`, and `set_category_folded` keep their bodies word for word, including the `?? null` and `?? []` on the four readers and the comment above `set_category_folded` about categories being open by default. Decision 20 states why the fallbacks stay.

### `tests/storage/seam_boundary.test.ts`

Three edits, no others.

- Delete the allowlist entry `"src/storage/user_store.ts"`.
- Delete the allowlist entry `"src/storage/session_state_store.ts"`, and the comment line `// Removed by Step 4.` that grouped the two, since the group is now empty.
- Update the header comment above the array, which states the number of entries in words, from "Nineteen files" to "Seventeen files".

Neither entry may be left in place: the test's third assertion fails when an allowlist entry no longer matches any forbidden pattern, and after this step neither module matches one. That is the ratchet, and it is what makes the allowlist shrink-only.

### Documentation

No file under `documentation/` changes in this step. The master plan assigns every documentation change to Step 7.

Two statements in `documentation/platform/data_and_storage.md` are worth carrying into Step 7's list, and neither is corrected here. Its "Unreadable stored data" section says that `read_all_users` draws the absent-versus-unreadable line and that "because every writer in `src/storage/user_store.ts` reads through it, a failed read refuses the whole write"; after this step the effect is unchanged but the mechanism is not — the writers read through the seam's JSON mutate, which validates the entry before it runs the change, and `read_all_users` is one reader among several. The same section lists the data the rule covers and already names the session state, which becomes true of the code in this step rather than only of the intent. The localStorage key list, the `Stored_user` field list, the session-state field list, and the sentence "categories are open by default, so only the exceptions are stored and the field goes with the last of them" all stay accurate.

`Status.md` and `documentation/roadmap_and_milestones.md` are updated by the session model, never by an agent.

### Tests

This section is the test agent's whole specification. The test agent writes the tests from it and from the new code, and reports a test that fails against the code as a finding rather than changing the source.

Both modules are synchronous localStorage code, so neither test file imports `fake-indexeddb`. `tests/storage/person_information_store.test.ts` is the reference for the halt-handler arrangement — a counting handler registered through `register_storage_failure_handler` in `beforeEach` and cleared through `clear_storage_failure_handler` in `afterEach`, with the cases asserting both the raised `Storage_failure` and the handler's call count — and it is the file the test agent reads for that shape. It is not changed.

Neither store exports its key constants, so a test that seeds or inspects a raw entry writes the literal key: `thinking_machines.users`, `thinking_machines.current_user_id`, `thinking_machines.session_state.<user_id>`, and `thinking_machines.onboarding_user_id` in sessionStorage. The boundary test scans `src/**/*.ts` only, so a test file may name `window.localStorage` and `window.sessionStorage` directly.

#### `tests/storage/user_store.test.ts` — extended

The existing file keeps its imports of `accumulate_watch_time`, `add_watch_time`, `begin_or_resume_onboarding_user`, `clear_current_user_id`, `create_user`, `delete_unnamed_user_records`, `delete_user_record`, `promote_onboarding_user_to_current`, `read_all_users`, `read_current_user`, `read_current_user_id`, `read_effective_current_user`, `read_named_users`, `read_onboarding_user`, `read_onboarding_user_id`, `read_watch_time_by_world`, `set_current_user`, `update_current_user`, and `update_onboarding_user` from `@src/storage/user_store`, and gains `read_expert_world_ids` and `assert_user_records_readable` from the same module. It gains `Storage_failure`, `register_storage_failure_handler`, and `clear_storage_failure_handler` from `@src/storage/seam/storage_failure`, and `afterEach` from `vitest` if it does not import it already. It keeps clearing both storage areas in `beforeEach`; it registers the counting halt handler there too and clears it in `afterEach`. It uses no module mock.

One private helper: a function that returns a complete user record as an object literal with the thirteen fields `Stored_user` declares, taking the overrides a case needs, so a case can seed a roster raw through `window.localStorage.setItem("thinking_machines.users", JSON.stringify([...]))` and a corruption case can delete or replace one field of it.

Behaviours that stay, asserted as they are today:

- `read_all_users()` equals the empty list on a fresh store, and the halt handler was not called.
- `create_user("Ada")` stores a complete record and makes it current: the returned record's `user_id` equals `read_current_user_id()`, and `read_current_user()` is that record.
- `delete_user_record` on an unknown id leaves the roster as it was.
- `delete_unnamed_user_records` keeps the named records in order.
- `add_watch_time` with a non-positive duration leaves `read_watch_time_by_world()` equal to `{}`.
- The onboarding user is parked per tab and promoted by `promote_onboarding_user_to_current`: after `begin_or_resume_onboarding_user()`, `read_onboarding_user_id()` is the new id and `read_current_user_id()` is unchanged; after `update_onboarding_user({ username: "Ada" })` and `promote_onboarding_user_to_current()`, `read_current_user_id()` is that id and `read_onboarding_user_id()` is `null`.

New cases for the halt rule:

- An unparseable roster raises from the read and nothing is written. Seed `window.localStorage.setItem("thinking_machines.users", "not json")`; assert that `read_all_users()` throws, that the thrown value is an instance of `Storage_failure`, that its message contains `the storage entry "thinking_machines.users"`, that the halt handler was called exactly once, and that `window.localStorage.getItem("thinking_machines.users")` still equals `"not json"`.
- An empty-string roster raises the same way. Seed `""` under the same key and assert that `read_all_users()` throws a `Storage_failure` and the entry is untouched. The current `read_all_users` already raises on it through its own `JSON.parse` failure; the case pins that the seam raises the same way.
- A roster that is not an array names the whole value. Seed `"{}"`; assert a `Storage_failure` whose message contains `field "record"`.
- A roster element missing a field raises and names its position. Seed two complete records and delete `username` from the second; assert a `Storage_failure` from `read_all_users()` whose message contains `field "[1].username"`, that the handler was called exactly once, and that the stored string is unchanged.
- The per-field expectations, one case each, all seeded as the only record in the roster and all asserted on the field path in the message: `user_id` as the empty string names `[0].user_id`; `language` as a number names `[0].language`; `wide_column` as the string `"false"` names `[0].wide_column`; `expert_world_ids` as an object names `[0].expert_world_ids`; `expert_world_ids` as `["clouds_in_the_sky", 7]` names `[0].expert_world_ids[1]`; `watch_time_by_world` as an array names `[0].watch_time_by_world`; `watch_time_by_world` as `{ clouds_in_the_sky: "60000" }` names `[0].watch_time_by_world.clouds_in_the_sky`.
- The legitimate values pass. A record with `username` as the empty string, every nullable field `null`, `expert_world_ids` empty, and `watch_time_by_world` empty reads back through `read_all_users()` as one record, the handler was not called, and `read_named_users()` equals the empty list for it.
- `assert_user_records_readable()` throws a `Storage_failure` for the unparseable seed and returns without throwing on a fresh store and on a roster of two complete records.
- The writers refuse on a damaged roster. With the unparseable roster seeded and `set_current_user("any-id")` called first, so that `update_current_user` reaches the roster through `read_current_user` instead of returning on a missing pointer, assert that each of `create_user("Ada")`, `delete_user_record("any-id")`, `delete_unnamed_user_records()`, and `update_current_user({ wide_column: true })` throws a `Storage_failure`, and that after all four `window.localStorage.getItem("thinking_machines.users")` still equals `"not json"`. This is the property the deleted comment above `read_all_users` used to promise, now provided by the seam.

New cases for the decided outcomes and the persisted shape:

- `delete_unnamed_user_records()` on a fresh store leaves `window.localStorage.getItem("thinking_machines.users")` equal to `null`. This is decision 10: an absent roster stays absent and no entry is materialised.
- `delete_user_record` on an unknown id leaves the stored string byte-for-byte as it was, read before and after through `window.localStorage.getItem`. The mutate answered `unchanged`.
- `delete_unnamed_user_records()` with no unnamed record leaves the stored string byte-for-byte as it was.
- `create_user` on a fresh store creates the entry: afterwards the raw entry parses to an array of length one, and `Object.keys` of that record, sorted, equals the sorted list of the thirteen field names `Stored_user` declares.
- `update_current_user({ username: "Grace" })` with two users in the roster changes only the current user's record: the other record is deeply equal to what it was, and `Object.keys` of the updated record, sorted, still equals the same thirteen names.
- `update_current_user({ wide_column: true })` with no current user writes nothing: the raw entry is unchanged.
- `read_expert_world_ids()` equals the empty list with no current user, and equals the stored array for a user whose record carries two ids. `read_watch_time_by_world()` equals `{}` with no current user and equals the stored object otherwise. The empty container is the no-current-user case only; this is L1's assertion.
- `add_watch_time("clouds_in_the_sky", 1000)` twice leaves `read_watch_time_by_world()` equal to `{ clouds_in_the_sky: 2000 }` and the stored record's `watch_time_by_world` equal to the same object.
- `set_current_user("abc")` then `read_current_user_id()` equals `"abc"` and `window.localStorage.getItem("thinking_machines.current_user_id")` equals `"abc"`; `clear_current_user_id()` then both are `null`.

#### `tests/storage/session_state_store.test.ts` — extended

The existing file keeps its imports of `clear_active_conversation_pointer`, `clear_turn_draft`, `delete_session_state`, `read_active_conversation_pointer`, `read_folded_category_ids`, `read_turn_draft`, `save_turn_draft`, `set_active_conversation_pointer`, and `set_category_folded` from `@src/storage/session_state_store`, and `create_user` and `set_current_user` from `@src/storage/user_store`. It gains `read_onboarding_resume_step`, `save_onboarding_resume_step`, and `clear_onboarding_resume_step` from the store, and `Storage_failure`, `register_storage_failure_handler`, and `clear_storage_failure_handler` from `@src/storage/seam/storage_failure`. It keeps clearing localStorage in `beforeEach`, registers the counting halt handler there, and clears it in `afterEach`. It uses no module mock.

One private helper: a function returning the entry key for a user id by concatenating `"thinking_machines.session_state."` with it, used for every raw seed and every raw inspection.

Behaviours that stay, asserted as they are today:

- With no user current, `read_active_conversation_pointer()`, `read_turn_draft()`, and `read_onboarding_resume_step()` are `null`, `read_folded_category_ids()` equals the empty list, and `set_active_conversation_pointer("c1")`, `save_turn_draft("x")`, and `set_category_folded("cat", true)` write nothing — localStorage holds no key with the session-state prefix afterwards.
- The pointer, the draft, and the folded categories round-trip per user and survive a user switch: with two users created and one current, the values written under the first read back after switching away and back, and the second user's reads are `null` and the empty list throughout.
- The entry reads as `null` from localStorage after the last folded category is unfolded, and after `delete_session_state`.
- Unfolding a category that was never folded changes nothing.

New cases for the halt rule:

- An unparseable entry raises from every read. With a user created and current, seed `"{oops"` under that user's key; assert that each of `read_active_conversation_pointer()`, `read_turn_draft()`, `read_onboarding_resume_step()`, and `read_folded_category_ids()` throws an instance of `Storage_failure` whose message contains `the storage entry "thinking_machines.session_state.<user_id>"`, and that the raw entry still equals `"{oops"`. One of the four also asserts that the handler was called exactly once for that one read.
- An unparseable entry raises from the mutate and the entry is untouched. With the same seed, assert that `set_active_conversation_pointer("c1")` throws a `Storage_failure`, that the handler was called exactly once, and that the raw entry still equals `"{oops"`. Repeat for `clear_turn_draft()`, which today would have removed the whole key, and for `set_category_folded("cat", true)`.
- An empty-string entry raises. Seed `""` and assert that `read_turn_draft()` throws a `Storage_failure`. This is the case the old `if (!raw)` treated as absence.
- An entry that is not an object raises naming the whole value. Seed `"[]"` and assert a `Storage_failure` whose message contains `field "record"`.
- The per-field expectations, one case each, seeded raw and asserted on the field path in the message: `{"turn_draft":7}` names `field "turn_draft"`; `{"active_conversation_id":""}` names `field "active_conversation_id"`; `{"onboarding_resume_step":""}` names `field "onboarding_resume_step"`; `{"folded_category_ids":"cat"}` names `field "folded_category_ids"`; `{"folded_category_ids":["cat",3]}` names `field "folded_category_ids[1]"`.
- The legitimate values pass. `{"turn_draft":""}` reads back with `read_turn_draft()` equal to the empty string and the handler not called; `{"folded_category_ids":[]}` reads back with `read_folded_category_ids()` equal to the empty list.

New cases for absence, creation, and the persisted shape:

- Absence stays a value. With a user created and current and no entry, `read_active_conversation_pointer()`, `read_turn_draft()`, and `read_onboarding_resume_step()` are `null`, `read_folded_category_ids()` equals the empty list, and the handler was not called.
- The first write creates the entry with exactly one field. With a user current and no entry, `set_active_conversation_pointer("c1")`; the raw entry parses deeply equal to `{ active_conversation_id: "c1" }` and `Object.keys` of it has length one.
- A clearing call on an absent entry writes nothing. With a user current and no entry, `clear_turn_draft()` leaves the raw entry `null`; `clear_active_conversation_pointer()` leaves it `null`; `set_category_folded("cat", false)` leaves it `null`. This is decision 19.
- A no-op call on an existing entry writes nothing. With `{ active_conversation_id: "c1" }` stored, read the raw string, call `set_category_folded("cat", false)`, and assert the raw string is identical. The mutate answered `unchanged`.
- The optional fields stay absent. With `{ active_conversation_id: "c1" }` stored, `save_turn_draft("hello")`; the raw entry's `Object.keys`, sorted, equals `["active_conversation_id", "turn_draft"]` and holds neither `onboarding_resume_step` nor `folded_category_ids`. This is the assertion that the persisted shape did not change.
- The last field removes the entry. With a user current, `set_category_folded("cat", true)` then `set_category_folded("cat", false)` leaves the raw entry `null`; with `{ active_conversation_id: "c1" }` also stored, the same pair leaves the entry holding `active_conversation_id` only.
- `delete_session_state` removes one user's entry only. With two users each holding a pointer, `delete_session_state(first_user_id)` leaves the first key `null` and the second key unchanged, and does so with an unparseable value seeded under the first key as well — the removal reads nothing, so it cannot be blocked by a damaged entry.

#### Behaviours to keep green without changing their files

- `tests/initial_route.test.ts` drives `determine_initial_route` through `write_stored_api_key`, `create_user`, `set_active_conversation_pointer`, and `save_onboarding_resume_step`, with no mock. Every one of those keeps its name and signature, and `determine_initial_route` in `src/initial_route.ts` is unchanged, so the file needs no edit. The master plan names it in the Step 4 gate, so it is run.
- `tests/storage/user_deletion.test.ts` mocks `@src/storage/user_database_deletion` wholesale and drives `delete_user` through the real user store and session state store. It asserts that the deleted user's session-state key reads as `null` afterwards — `delete_session_state` still removes exactly that key — and that the current-user pointer moves or clears — `read_named_users`, `set_current_user`, and `clear_current_user_id` are unchanged in name, signature, and effect. No edit; it is run.
- `tests/pages/prompt_box.test.ts` partially mocks `@src/storage/session_state_store` with a `vi.mock` factory that spreads the actual module, so the real module is still loaded and its import of `read_current_user_id` still resolves; it uses the real user store through `create_user`, `read_current_user`, and `update_current_user`, all unchanged. No edit; it is run once as a confirmation, because both mocked modules' real code now imports the seam and the file's module graph changed even though its cases did not.
- The ten files that create a real user through `create_user` and use the real modules with cleared storage, asserting nothing about storage internals — `tests/ui/fixed_actions.test.ts`, `tests/ui/column_width.test.ts`, `tests/thinking_visuals/blank_screen.test.ts`, `tests/localisation/document_language.test.ts`, `tests/localisation/current_UI_strings.test.ts`, `tests/fonts/font_application.test.ts`, `tests/pages/users_page.test.ts`, `tests/pages/technical_config_page.test.ts`, `tests/pages/conversation_page.test.ts`, `tests/otis/dynamic_intents.test.ts` — need no change, because every export of both modules keeps its name and its signature and `create_user` still writes a complete record that the validator accepts. They are not in the verification list.
- `tests/storage/person_information_store.test.ts` is not changed. It is named here only as the reference for the halt-handler arrangement.

### Verification

Run these as separate invocations, never chained and never in parallel.

- `npx tsc`
- `npx vitest run tests/storage/user_store.test.ts`
- `npx vitest run tests/storage/session_state_store.test.ts`
- `npx vitest run tests/storage/seam_boundary.test.ts`
- `npx vitest run tests/initial_route.test.ts`
- `npx vitest run tests/storage/user_deletion.test.ts`
- `npx vitest run tests/pages/prompt_box.test.ts`

Never `npm test`. The gate is `tsc` clean plus the three edited test files green and the three confirmation files green, the initial-route file among them as the master plan requires.

If `tsc` reports `Fatal process out of memory`, or many tests crash at once with no assertion behind them: stop and report. Do not retry.

### The boot path

Confirmed against the code, unchanged by this step.

`src/main.ts` calls `install_storage_failure_halt(application_root)` before its `try`, so the handler is registered before `assert_user_records_readable()` runs. When `read_all_users` now fails, `report_storage_failure` in `src/storage/seam/storage_failure.ts` builds the `Storage_failure`, calls the handler, and then throws. The handler in `src/storage_failure_halt.ts` logs through `console.error` and `log_uncaught_error`, chooses the phase from `application_root.hasChildNodes()` — `boot`, because nothing has rendered at that point — renders `render_storage_failure_notice`, and sets its rendered flag. The `catch` in `src/main.ts` then logs the error again through `console.error` and checks `storage_failure_notice_was_rendered()`, which is now true, so it does not render a second time. One render, and the rest of the boot block — `clear_onboarding_user_id`, `delete_unnamed_user_records`, `load_custom_styles_for_current_user`, and `navigate(determine_initial_route())` — never runs, so the sweep cannot rewrite the roster it could not read. That is the same end state `unreadable_user_records_error` produced, reached through the seam and with the seam's wording.

A failure later in the boot block behaves the same way, with the same phase, because nothing has rendered until `navigate` runs.

### The catch sites

Confirmed against the code. In every case `report_storage_failure` calls the halt handler before it throws, so by the time any of these catches runs the notice has already replaced the application root and the status text lands in a replaced root. None of the five is changed.

Three of the five can see a `Storage_failure` from this step's two stores:

- The `try` around `execute_pending_turn` in `handle_send` in `src/pages/prompt_box.ts`. `execute_pending_turn_unguarded` in `src/otis/conversation_turn.ts` awaits `read_active_conversation`, which reads the pointer through `read_active_conversation_pointer` from the session state store, and calls `read_current_user` from the user store before it composes the turn; `build_user_context_for_current_user` in `src/otis/otis_user_context.ts` calls `read_current_user` as well. The catch calls `on_reply_failed` with the message.
- The catch in `resume_unfinished_turn`, nested inside `initialize_conversation_page` in `src/pages/conversation_page.ts`, around its `execute_pending_turn` call. It reaches both stores by the same two paths and renders the waiting area as `failed` with the detail.
- The `run_pending_turn` catch in `src/pages/onboarding/meet_otis_step.ts`. Its `try` wraps `build_user_context_for_current_user`, so it can see a `Storage_failure` from the user store. It writes `text.conversation.thinking_interrupted` plus the message.

Two cannot:

- The initial-load catch in `initialize_meet_otis_step` in `src/pages/onboarding/meet_otis_step.ts`. Its `try` wraps `read_person_information`, the conditional `write_person_information`, and `read_meeting` only. The file's `read_current_user()` call sits above that `try`, and its `clear_onboarding_resume_step()` call sits inside the `continue_to_next_step` click handler, so neither of this step's stores is reached inside it.
- The `submit_new_turn` catch in the same file. Its `try` wraps `append_meeting_turn` only, which is the meeting store.

Paths that reach these two stores with no catch at all are named here so the reviewer does not look for one. None is changed; the master plan forbids changing catch sites and this step adds none.

- Every navigation. `navigate` in `src/app_router.ts` calls `apply_current_user_theme`, `apply_current_user_font`, and `apply_current_user_document_language`, each of which reads the user store, then `render_route`, which calls `apply_column_width` — `read_wide_column` in `src/ui/column_width.ts` reads the user store — and `mount_route_fixed_actions`, whose `home_action_for` and `configuration_action_for` in `src/ui/fixed_actions.ts` call `read_current_user`. The first navigation runs inside the boot `try` in `src/main.ts`; every later one is called from a click listener with no catch, so a `Storage_failure` there is an uncaught error that `install_uncaught_error_logging` logs, after the halt has replaced the root.
- The Home fixed action for the conversation routes in `src/ui/fixed_actions.ts` calls `clear_active_conversation_pointer()` and then `clear_turn_draft()` in a synchronous click listener with no catch.
- The category header listener in `src/pages/home_page.ts` calls `set_category_folded`, and the shelf-row listener calls `set_active_conversation_pointer`; both are synchronous click listeners with no catch. `render_home` reads `read_current_user()` and `read_folded_category_ids()` with no catch either, from an `async` function the router discards.
- `handle_send` in `src/pages/prompt_box.ts` calls `clear_turn_draft()` between its two `try` blocks, so that call is inside neither; it also awaits `session.persist_if_needed()` before them, which reaches `set_active_conversation_pointer` through `begin_new_conversation_session` in `src/pages/conversation_session.ts`. A `Storage_failure` from either rejects `handle_send`, whose promise the click listener discards with `void`, and becomes an unhandled rejection. `create_prompt_box` also calls `read_turn_draft()` and `read_current_user()` while it builds the box, inside the page render and with no catch.
- `autosave_draft` in `src/pages/prompt_box.ts` calls `clear_turn_draft()` or `save_turn_draft(text)` and is started as `void autosave_draft()` from the idle timer, so a rejection there is unhandled.
- `toggle_wide_column` in `src/ui/column_width.ts` calls `update_current_user` from the column-width button's click listener.
- The delete handler in `build_user_row` in `src/pages/users_page.ts` awaits `delete_user` in an `async` click listener with no catch, so a `Storage_failure` from `delete_user_record`, `read_named_users`, or `set_current_user` is an unhandled rejection. This is the Users page gap the master plan records against Step 5, and it is not widened here.
- `render_onboarding_step` in `src/pages/onboarding/onboarding.ts` calls `save_onboarding_resume_step` before it dispatches to a step, from the router's synchronous path.
- The onboarding steps' own listeners: `choose` in `src/pages/onboarding/language_step.ts` calls `begin_or_resume_onboarding_user` and `update_effective_current_user`, `choose` in `src/pages/onboarding/visual_representation_step.ts` calls `update_effective_current_user`, and the submit handler in `src/pages/onboarding/name_step.ts` calls `update_onboarding_user` and `promote_onboarding_user_to_current`. All are click listeners with no catch.
- The appearance controls in `src/pages/appearance_controls.ts` and `src/pages/user_appearance_page.ts` call `update_effective_current_user` and `update_current_user` from change listeners with no catch; `write_blank_screen_color` in `src/thinking_visuals/visuals/blank_screen.ts` and `toggle_expert` in `src/thinking_visuals/panels/world_panels.ts` do the same.
- The console helpers in `src/dev/` call `read_named_users` and `read_current_user_id` from functions the person invokes by hand; a failure there rejects at the console.

### Risks and open points

- `mutate_JSON_entry` in `src/storage/seam/local_storage_seam.ts` writes whatever its `create` callback built and ignores the change callback's answer on that path, including `remove`. The session state store therefore does not pass `create` and builds its first entry itself on the `absent` outcome, per decision 19. That is the one place where the seam cannot express what this step wants in one call. The seam is not changed, as the step's terms require; if the reviewer would rather have the seam honour the answer on the create path, that is a Step 1 revision and it would let `update_current_session_state` collapse to one call.
- The `changed`-versus-`unchanged` decision rests on comparing `JSON.stringify` of the state before and after the change. It is exact for this value type — four fields of string, string, string, and array of string, all JSON round-tripped — and a change that deleted and re-added the same field in a different order would report `changed` and rewrite identical content, which is harmless. The alternative is to thread the answer through all seven exported mutators, which is more code at seven sites for a more precise answer nothing reads.
- `delete_unnamed_user_records` no longer materialises the roster entry on a fresh install, per decision 10. The observable differences are that `window.localStorage.getItem("thinking_machines.users")` reads as `null` until the first user is created, and that a backup taken before then holds no `thinking_machines.users` entry. Nothing in the application reads the raw entry, and `read_all_users` reads the same empty roster either way, but the reviewer should confirm that the backup archive's key set is allowed to shrink in that case.
- `expert_world_ids` elements are validated as non-empty strings. A stored empty element would halt the application, and no code path can write one: the ids come from each world's own `world_id` literal through `create_world_panels`. If the reviewer prefers the weaker `expect_string`, the change is one call and nothing else moves.
- `update_user_by_id` builds `{ ...users[index], ...changes }`, so a caller that passed a `changes` object holding an explicit `undefined` for a field would produce a record that the re-validation refuses, and the write would halt instead of silently dropping the field as it does today. No caller does: `update_current_user` is called with a `username`, a `language`, a `visual_representation`, a `wide_column`, and a `prompt_box_maximized`, `update_effective_current_user` with a `theme`, a `font_size`, a `reading_font`, a `code_font`, a `visual_representation`, a `language`, a `blank_screen_color`, an `expert_world_ids`, and a `watch_time_by_world`, and `update_onboarding_user` with a `username`; every one of them is a concrete value at its call site. The reviewer should check that list against the code rather than take it on trust.
- The master plan lists `write_all_users` among the functions moving onto the JSON mutate. Expressing each of its four callers as a mutate leaves it with no caller, and `noUnusedLocals` in `tsconfig.json` would fail `tsc` on it, so it is deleted instead. Nothing outside the module ever saw it.
- The master plan says `read_expert_world_ids` and `read_watch_time_by_world` lose the `??` while the `?.` stays. Read literally that widens both return types to include `undefined` and breaks `create_world_panels` and `should_appear`. Decision 12 keeps the intent and the declared return types by turning the optional chain into an explicit null check, which is a one-line rewrite of each body rather than the textual change the master plan describes.
- A damaged session-state entry for one user halts the application for everyone, because the pointer read runs at boot through `determine_initial_route` for whichever user is current. That is the accepted consequence of the application-wide halt, and the repair is by hand. `delete_session_state` still works on a damaged entry, so a user whose state is broken can be deleted from the Users page if the boot gets that far; whether the notice should say so is Step 7's wording question, not this step's.
- `delete_session_state("")` would remove the entry under the bare prefix, because the prefix alone is a non-empty and therefore usable key. No caller can produce it: `delete_user` is reached only from the Users page delete handler with a record's own `user_id`. The same holds for `read_session_state("")`, which would read that key. It is named here because the seam's key check cannot catch it.
- The roster validator names a non-array value `field "record"`, which reads slightly oddly for an array. It follows the convention Step 2 set and Step 3 kept, and changing it for this one entry would make the seam's location text inconsistent across the stores.
- An archive restored into this install can still carry a damaged roster or a damaged session-state entry, and the halt then fires at the next boot rather than at the restore. Step 6 adds the pre-confirmation validation that refuses such an archive, and it imports `validate_stored_user_roster` and `validate_stored_session_state` for exactly that, with the session-state entries matched by prefix. Nothing about that is built here.
- Both modules are now fully on the seam while `src/storage/technical_config_storage.ts` still reads `thinking_machines.anthropic_api_key` and the model settings raw, so `determine_initial_route` mixes one checked read with one unchecked one until Step 5. That is the same staged asymmetry Step 3 left between the conversations and the categories, and it resolves in Step 5.
