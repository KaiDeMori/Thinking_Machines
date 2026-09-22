# Storage seam, Step 5 — the remaining stores

Step 5 moves the last seven store modules onto the seam built in Step 1 and then empties `src/storage/indexed_db.ts` of the one transaction helper that loses its last importer. `src/storage/conversation_category_store.ts`, `src/storage/custom_style_store.ts`, `src/storage/notebook_store.ts`, `src/storage/meeting_store.ts`, and `src/storage/tool_result_store.ts` each gain the constructing validators for their `Stored_*` types and express every read, put, delete, and mutation through the seam; `src/storage/user_database_deletion.ts` is expressed on the seam's transaction handle over the same seven object stores; `src/storage/technical_config_storage.ts` runs every entry through the seam's string operations. After this step no store module names `localStorage`, `sessionStorage`, `indexedDB`, an `IDB*` type, `open_thinking_machines_database`, or an `as Stored_` cast, and the boundary test's allowlist loses all seven modules. The step closes L2: `update_notebook` becomes one `mutate_record` with `create`, so the get and the put share one transaction and two concurrent page writes cannot lose one. It closes the last two cross-user read paths: `read_categories_for_user` and `read_custom_styles_for_user` receive their key validated and wrapped in `IDBKeyRange.only` inside the seam. It moves the L3 read onto the seam, so a failure of `load_custom_styles_for_current_user` reaches the halt installed in Step 1 instead of leaving the cache silently empty. It closes the Users page gap: `assert_usable_user_id` goes and the seam's key validation raises a `Storage_failure` that reaches the halt, with the deletion transaction aborted and nothing written. Two logical-absence errors join the two from Step 3: `Category_absent_error` for `rename_category` and `Meeting_turn_absent_error` for `store_meeting_reply`. Every existing export keeps its name and its signature, so no consumer of any of the eight modules changes.

The stores are done in one implementation pass, in a fixed order, and one test pass. The order and the reason are under "The order and the passes".

Register: plain, precise engineering English. No line numbers anywhere in this plan; refer to files, functions, sections, and concepts by name.

## Decisions already made

### From `Tasks/storage_seam.md` — binding, not open to this plan or its reviewer

The step section, copied from the master plan:

> ### Step 5 — The remaining stores
> One detailed plan; the plan orders the stores and may gate them one at a time.
> - `src/storage/conversation_category_store.ts`: validator; index read through the seam; `rename_category` through mutate, raising on `absent` the way Step 3 does.
> - `src/storage/custom_style_store.ts`: validator with `image_blob` as `instanceof Blob` and `settings` as an object; index read through the seam; put and delete through the seam.
> - `src/storage/notebook_store.ts`: validator; `update_notebook` becomes one mutate with `create`, so the get and the put share one transaction. Closes L2.
> - `src/storage/meeting_store.ts`: validators for `Stored_meeting` and `Stored_meeting_turn`; `mutate_meeting` becomes one mutate with `create`, the reference pattern generalised.
> - `src/storage/tool_result_store.ts`: validator; `write_tool_results_for_turn` puts through the handle in one transaction; `read_tool_results_for_turns` through the index read, one call per turn or one handle transaction, the plan's choice.
> - `src/storage/user_database_deletion.ts`: expressed on the handle: get by index for the conversations with their deletes and their tool-result deletes, get keys by index for the categories and the custom styles, delete by key for the notebook and the person information, delete by compound-key prefix for the meetings. `assert_usable_user_id` goes; the seam's key validation replaces it and a failure aborts the transaction with nothing written.
> - `src/storage/technical_config_storage.ts`: every entry through the string operations. The validate-and-fall-back reads for the model and the effort stay exactly as they are: these entries are per-install settings with a legitimate default, and the fallback is never written back.
> - `src/storage/indexed_db.ts`: `run_write_transaction`, `run_multi_store_write_transaction`, and `await_request` go once no store imports them; the schema and the opener stay.
> - The allowlist loses every module above.
> Closes L2, the other two cross-user read paths, and moves the L3 read. Gate: `tsc` clean; the touched test files green.

The findings this step closes or moves, copied from the master plan's "The open findings":

> - L2 — `update_notebook` in `src/storage/notebook_store.ts` reads in one transaction and writes in another. Two concurrent writes lose one page. Step 5.
> - L3 — `load_custom_styles_for_current_user` is started with `void` in `src/main.ts`. A rejection leaves the cache empty and the shelf states that no saved styles exist. Step 5: once the read moves onto the seam, its failure reaches the halt installed in Step 1.
> - Cross-user exposure — `read_conversations_for_user` and `count_conversations_for_user` in `src/storage/conversation_store.ts`, `read_categories_for_user` in `src/storage/conversation_category_store.ts`, and `read_custom_styles_for_user` in `src/storage/custom_style_store.ts` pass `user_id` bare to `getAll` or `count`. An `undefined` id returns every user's records. Steps 3 and 5.
> - The Users page gap — the click handler in `src/pages/users_page.ts` awaits `delete_user` without a catch, so the error `assert_usable_user_id` raises reaches the console only. Step 5: once the deletion moves onto the seam, an unusable key raises a `Storage_failure` that reaches the halt installed in Step 1.

The two conversation-store paths closed in Step 3 are not touched again; the two cross-user paths this step closes are the categories and the custom styles.

The decisions from the master plan that this step rests on:

- The halt rule. A read that fails raises and names what could not be read. Nothing is written or deleted on that path. No migration, no repair, no fallback value.
- Absent is a value, unreadable is an error. A missing record reads as `null`, a missing collection as the empty list. A record that fails its validator, or a key that cannot be used, raises. No three-state result type.
- One unreadable record fails the whole read. `read_categories_for_user`, `read_custom_styles_for_user`, and `read_tool_results_for_turns` each return every record validated, or raise. A partial result is a substitute and is forbidden.
- The halt is application-wide, mid-session as at boot. The seam reports to the handler registered at boot and then throws. A caller that catches the error cannot undo the halt.
- Validators are hand-written, shallow, and constructing. Each `Stored_*` type gets one validator beside its declaration, in its store module, built field by field from the blocks in `src/storage/seam/record_validation.ts`, so a field added to the interface fails `tsc` inside the validator. Own nested types validate recursively — each turn inside a meeting, the outcome union inside a tool result. SDK types validate by container only: `messages` is an array, nothing deeper.
- Validation runs on every read and on every write, inside the seam, with the same function.
- Keys are validated and never passed bare. An index query is always wrapped in `IDBKeyRange.only`, inside the seam, and a key range is built only inside the named prefix-delete operation.
- Single-request operations are promise-based, each in its own transaction. Multi-step operations run in one transaction on the typed handle whose operations take continuations and never return promises.
- A write that may skip reports its outcome: `written`, `created`, `absent`, `unchanged`. With a `create` argument the mutate builds the record on absence and reports `created`; without one it reports `absent` and writes nothing.
- Never catch a `Storage_failure` to continue. The only catch sites that may see one are the five listed under "The halt" in the master plan, and they are not changed.
- Error text is English and never translated. No catalog work.
- The storage shape is frozen. No store, index, key path, key, or persisted field changes. The database version stays at one.
- The boundary is strict and checked by `tests/storage/seam_boundary.test.ts`, whose allowlist shrinks by every step and never grows.
- The test harness is `fake-indexeddb`, imported as `fake-indexeddb/auto` at the top of each test file that needs a database and never through a global setup.
- Step 7 owns every change under `documentation/`. `Status.md` and `documentation/roadmap_and_milestones.md` are the session model's, never an agent's.

Two further points are binding here in the same way, settled by the session model for this step:

- The seam is finished and is used as it stands. `src/storage/seam/storage_failure.ts`, `src/storage/seam/record_validation.ts`, `src/storage/seam/local_storage_seam.ts`, and `src/storage/seam/database_seam.ts` are not changed by this step. Where the seam cannot express something this step needs, the store works around it and the point is recorded under "Risks and open points" rather than planned as a seam change.
- The pipeline for this step is split. A Sonnet implementer changes the source only and never opens `tests/`; its gate is `tsc` clean. A Sonnet test agent afterwards writes and updates the tests from the Tests section below and from the new code. The Tests section is therefore the test agent's whole specification.

### Chosen by this plan — open to the reviewer

Each of these is mine, not the master plan's.

1. The validators are named `validate_stored_conversation_category`, `validate_stored_custom_style`, `validate_stored_notebook`, `validate_stored_meeting`, `validate_stored_meeting_turn`, `validate_stored_tool_result`, and `validate_stored_tool_result_outcome`, following the convention Step 2 set and Steps 3 and 4 kept: `validate_` plus the validated type name lower-cased. All seven are exported, because Step 6 imports every store's validator into `src/backup/restore_backup.ts`, and because the nested ones are the natural unit for the corruption cases.
2. One implementation pass in a fixed order, not a gate per store. Reason under "The order and the passes": only two ordering constraints exist in the code, and a gate per store would cost seven `tsc` runs for nothing.
3. `run_multi_store_write_transaction` is deleted from `src/storage/indexed_db.ts`; `run_write_transaction` and `await_request` stay there, unchanged. Reason: after this step `run_multi_store_write_transaction` has no importer anywhere in `src/`, while `run_write_transaction` is still imported by `write_entry` in `src/diagnostics/browser_log_store.ts` and `await_request` by that module, by `read_all_object_stores` in `src/backup/persistence_sweep.ts`, and by the two dev dump helpers. The master plan's sentence "go once no store imports them" was written without those four importers in view. Moving the two survivors into their callers would change `src/diagnostics/`, `src/dev/`, and `src/backup/`, and all three are out of scope here. `src/storage/indexed_db.ts` stays on the boundary allowlist as the schema module either way, so leaving them costs nothing. The comment above `run_multi_store_write_transaction` goes with the function; the comment above `run_write_transaction` stays word for word, because it still explains why that helper resolves on the transaction.
4. `rename_category` raises the new `Category_absent_error` on the seam's `absent` outcome, and answers `unchanged` when the normalised name equals the stored one. Reason: the raise is the master plan's rule for a mutation that reports `absent`, applied the way Step 3 applied it; the `unchanged` answer costs one line and keeps a rename that changes nothing from rewriting the record, which is what the seam's contract asks the change callback for. The one caller is traced under "The catch sites".
5. One error class for the meeting store, `Meeting_turn_absent_error`, and none for an absent meeting record. Reason: `mutate_meeting` passes `create`, so the seam never reports `absent` for this store — an absent meeting becomes a meeting with no turns, and `store_meeting_reply` then fails to find its turn and raises the turn error with nothing written. A class for a state the code cannot reach would be dead.
6. `store_meeting_reply` raises where it skips silently today. Reason: this is H3's shape in the meeting store — the caller treats the resolution as a completed store and a paid-for reply is discarded. `run_pending_turn` in `src/pages/onboarding/meet_otis_step.ts` awaits it inside a `try` whose `catch` writes the status line, so the raise renders as the interrupted-thinking line plus the error's own sentence, which is the same rendering H3 gets on the conversation page.
7. `delete_notebook_page` for a page that is not in the notebook answers `unchanged` and writes nothing, rather than raising. Reason: this is the case Step 3 decided for `mark_turn_revealed`. The record is found and the nested element is not, the end state the caller asked for already holds, nothing downstream is computed from the skip, and the only way to reach it is a race — the tool dispatch in `create_notebook_dispatch` reads the notebook first and returns an error result for a missing page before any effect is applied, so the store-level miss means another round or another tab removed the page meanwhile. A raise would reject the whole turn through `drive_tool_loop` for a page that is already gone.
8. `read_tool_results_for_turns` runs as one handle transaction with one `get_records_by_index_key` per turn id, not one promise-based `read_records_by_index_key` per turn. Reason: the promise-based operation opens and closes the database once per call, so a conversation page load would open the database once per complete turn, where today it opens it once; and one transaction holds the whole map at one point in time, which is what `reload_to_latest` in `src/pages/conversation_page.ts` reads it for. The cost is that `run_storage_transaction` is the seam's only multi-step entry and runs `readwrite`, so a pure read takes a readwrite transaction on `tool_results`; that is recorded under Risks.
9. `category_id`, `user_id`, `name`, and `created_at` in `Stored_conversation_category` are all checked with `expect_non_empty_string`. Reason: `category_id` is the store's key and is handed to `delete_record`, `user_id` is the `by_user` index key, and an empty `name` is a category `find_category_by_name` can never match — `comparable_category_name` of it is the empty string and the function returns `null` for a blank wanted name — so it would be an entry no code path can rename, merge, or reach, which is Step 4's own criterion for the stricter check.
10. In `Stored_custom_style`, `style_id`, `user_id`, `world_id`, and `created_at` are checked with `expect_non_empty_string` and `display_name` with `expect_string`. Reason: the first two are the key and the index key, `world_id` is compared for identity in `select_world_styles` and `custom_styles_for_world` so an empty one belongs to no world and no shelf, and `created_at` is the ordering key of the user band; `display_name` is free text shown as a caption, where the empty string is a cosmetic defect and not an unreachable record, and the custom styles load at boot, so a strict check there would widen the halt surface for a caption.
11. `settings` is checked with `expect_object` and assigned to the declared `object`. The assignment holds: `expect_object` returns `Record<string, unknown>`, which is assignable to `object`. Validation stops at the container, as the master plan fixes, because the field is the world's own flat engine object, stored opaque and cast back by the loading world.
12. `Stored_notebook.pages` is validated as an object whose every value is a string, and the validator reconstructs it through `Object.entries` and `Object.fromEntries`, which both follow the object's own property order, so the page order `notebook_page_titles` lists is preserved. The mapper carries an explicit tuple return type, for the reason Step 4 recorded: without it the mapped array widens and `Object.fromEntries` falls to its `any` overload.
13. `Stored_meeting_turn.user_message` is checked with `expect_string` and `turn_id` and `created_at` with `expect_non_empty_string`; `messages` is validated by container only and cast to `Message_param[]`; `message_id` is composed as `expectation_allowing_absence(expectation_allowing_null(expect_string))`. Reason: this is exactly the composition Step 3 used for `Stored_turn`, and the two turn types carry the same two fields for the same reason.
14. `meeting_kind` goes through `expect_one_of` against a module-level list typed `readonly Meeting_kind[]`, as Step 3 did for `turn_status`. Reason: the field is part of the store's compound key and is a literal union, so `expect_string` would return a `string` that is not assignable to it and a constructing validator would need a cast.
15. `Stored_tool_result_outcome` is constructed arm by arm in a `switch` on `outcome`, with `case "ok"` and the error arm in `default`, so a new arm added to the union fails `tsc` inside the validator. Reason: it is the store's own discriminated union, not an SDK type, and the boundary test forbids an `as Stored_` cast in this module from this step on, so a container-only check could not produce the type. `record` inside the `ok` arm is validated by container only, which matches its declared `Record<string, unknown>` exactly.
16. `tool_name` is checked with `expect_non_empty_string`. Reason: it is the lookup key into `tool_entry_registry`, the same role `intent_id` has in `Stored_turn`, which Step 3 checked the same way.
17. `delete_user_database_records` reads the user's conversations through `get_records_by_index_key` with `validate_stored_conversation` imported from the conversation store, so a conversation that fails its validator halts the deletion with nothing written. That is the rule applied rather than a choice: the handle's record read validates, the master plan fixes the operation, and "one unreadable record fails the whole read" is settled. The consequence is that a user whose data is damaged cannot be deleted from the Users page until the damaged record is repaired or removed by hand; it is recorded under Risks.
18. The comment in `src/storage/user_database_deletion.ts` that explains why a missing notebook or person-information record needs no guard is reworded to state the same reason without naming the browser interface, and the comment about the meetings key range is replaced by a one-line statement that the prefix delete's precondition holds. Reason: the module comes off the boundary allowlist in this step, and keeping its whole text — comments included — clear of every forbidden identifier means its removal from the list cannot depend on how the boundary test treats comments. The range mechanics themselves are now stated once, at `delete_records_with_key_prefix` in the seam.
19. The five modules that gain validators keep every other comment word for word, and the two comments that describe a mechanism this step removes go with it: the one above `read_tool_results_for_turns` about issuing every request before the first await, and the doc comment's second sentence above `delete_user_database_records` naming the old multi-store helper's rule.
20. `read_custom_styles_for_user` still returns the index order and does not sort. Reason: it does not sort today, and `all_custom_styles` and `select_world_styles` in `src/thinking_visuals/custom_styles.ts` order the entries themselves.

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

New files: none. Every source change is to an existing file.

Changed files:

- `src/storage/conversation_category_store.ts` — the validator, the logical-absence error, the index read, the put, the mutate, the import list.
- `src/storage/custom_style_store.ts` — the validator, the index read, the put, the delete, the import list.
- `src/storage/notebook_store.ts` — the validator, the read, the one mutate with `create`, the two page writers, the import list.
- `src/storage/meeting_store.ts` — the two validators, the logical-absence error, the read, the one mutate with `create`, the two writers, the import list.
- `src/storage/tool_result_store.ts` — the two validators, the handle put, the handle read, the import list.
- `src/storage/user_database_deletion.ts` — the whole deletion on the handle, `assert_usable_user_id` and the private raw tool-result deletion removed, the import list.
- `src/storage/technical_config_storage.ts` — every entry through the seam's string operations, the import list.
- `src/storage/indexed_db.ts` — `run_multi_store_write_transaction` and its comment removed.
- `tests/storage/conversation_category_store.test.ts` — the harness and the database cases.
- `tests/storage/custom_style_store.test.ts` — the harness and the database cases.
- `tests/storage/notebook_store.test.ts` — new.
- `tests/storage/meeting_store.test.ts` — the harness and the database cases.
- `tests/storage/tool_result_store.test.ts` — the harness and the database cases.
- `tests/storage/user_database_deletion.test.ts` — new.
- `tests/storage/seam_boundary.test.ts` — seven allowlist entries and their comment line removed, the header count updated.

Deliberately not changed:

- The storage shape. `conversation_categories` stays keyed by `category_id` with its `by_user` index; `custom_styles` keyed by `style_id` with its `by_user` index; `notebooks` and `person_information` keyed by `user_id`; `meetings` keyed by `["user_id", "meeting_kind"]`; `tool_results` keyed by `["turn_id", "tool_use_id"]` with its `by_turn_id` index; `conversations` keyed by `conversation_id` with its three indexes. The localStorage keys `thinking_machines.anthropic_api_key`, `thinking_machines.cache_enabled`, `thinking_machines.cache_TTL`, `thinking_machines.otis_model`, `thinking_machines.otis_reasoning_effort`, and `thinking_machines.model_selection_revealed` keep their names and their raw string contents. No persisted field changes. The database version constant in `src/storage/indexed_db.ts` stays at one.
- The schema and the opener in `src/storage/indexed_db.ts`: `onupgradeneeded`, every store and index name constant, `open_thinking_machines_database`, `run_write_transaction`, and `await_request`. Only `run_multi_store_write_transaction` goes. Decision 3 states why.
- `src/storage/seam/storage_failure.ts`, `src/storage/seam/record_validation.ts`, `src/storage/seam/local_storage_seam.ts`, `src/storage/seam/database_seam.ts` — all four untouched. This step uses `read_record`, `read_records_by_index_key`, `put_record`, `delete_record`, `mutate_record`, `run_storage_transaction`, the handle's `get_records_by_index_key`, `get_primary_keys_by_index_key`, `put_record`, `delete_record`, and `delete_records_with_key_prefix`, the local storage seam's `read_string_entry`, `write_string_entry`, and `remove_entry`, and the validation blocks `expect_array`, `expect_blob`, `expect_boolean`, `expect_non_empty_string`, `expect_object`, `expect_one_of`, `expect_optional_array`, `expect_optional_string`, `expect_string`, `expectation_allowing_absence`, `expectation_allowing_null`, and `join_field_path`, all as they stand. No new block is added; see Risks for the two places where the seam's shape steers a store's code.
- Every store not named in the step: `src/storage/conversation_store.ts`, `src/storage/person_information_store.ts`, `src/storage/session_state_store.ts`, `src/storage/user_store.ts`, `src/storage/usage_records_store.ts`, `src/storage/user_deletion.ts`. `src/storage/conversation_store.ts` is read from in this step — `delete_tool_results_of_turns`, `validate_stored_conversation`, and `compare_by_created_at` are imported from it — and none of the three changes. `src/storage/usage_records_store.ts` stays raw and stays on the boundary allowlist until Step 6.
- `src/storage/user_deletion.ts` — unchanged. `delete_user` calls `delete_user_database_records` first and its signature is unchanged, so the ordering holds: the database rows go, then the session-state key, then the record, then the pointer.
- Every consumer of `src/storage/conversation_category_store.ts`: `src/pages/home_page.ts`, `src/conversation_history/sort_conversation_flow.ts`, `src/conversation_history/sort_conversation_dialog.ts`, `src/conversation_history/conversation_history_write_tools.ts`, `src/conversation_history/conversation_history_snapshot.ts`, `src/dev/conversation_history_console_helper.ts`, and the four type-only importers `src/conversation_history/sort_proposal.ts`, `src/conversation_history/shelf.ts`, `src/conversation_history/conversation_history_read_tools.ts`, `src/conversation_history/conversation_history_overview.ts`. None changes: `read_categories_for_user`, `create_category`, `rename_category`, `find_category_by_name`, and `normalise_category_name` keep their names and signatures, and `Stored_conversation_category` keeps its shape.
- `src/thinking_visuals/custom_styles.ts` — unchanged. `read_custom_styles_for_user`, `put_custom_style`, `delete_custom_style_record`, `build_custom_style_record`, and `mint_style_id` keep their names and signatures, and `Stored_custom_style` keeps its shape. L3 needs no change here; see "L3 after this step".
- `src/main.ts` — unchanged. It installs the halt through `install_storage_failure_halt` before its `try` and still starts `load_custom_styles_for_current_user` with `void`. See "L3 after this step".
- Every consumer of `src/storage/notebook_store.ts`: `src/otis/notebook_tools.ts`, `src/otis/otis_user_context.ts`, `src/thinking_visuals/thinking_visual_content.ts`, and the type-only `src/dev/notebook_dump_console_helper.ts`. None changes: `read_notebook`, `write_notebook_page`, and `delete_notebook_page` keep their names and signatures, `read_notebook` still returns `null` for an absent record, and `Stored_notebook` keeps its shape. `create_notebook_dispatch` keeps reading the notebook before it evaluates, so decision 7 leaves its behaviour as it is.
- Every consumer of `src/storage/meeting_store.ts`: `src/pages/onboarding/meet_otis_step.ts` and the type-only `src/dev/meeting_dump_console_helper.ts`. Neither changes: `read_meeting`, `append_meeting_turn`, `store_meeting_reply`, and `build_meeting_turn_record` keep their names and signatures, and `Stored_meeting` and `Stored_meeting_turn` keep their shapes. The new `Meeting_turn_absent_error` is rendered by the existing `run_pending_turn` catch and needs no code there.
- Every consumer of `src/storage/tool_result_store.ts`: `src/pages/conversation_page.ts`, `src/otis/conversation_turn.ts`, and the type-only `src/otis/tool_entry_registry.ts`. None changes: `read_tool_results_for_turns` still returns a `Map` holding only the turns that have rows, `write_tool_results_for_turn` still returns early for an empty entry list, and `to_stored_tool_results` stays pure and untouched.
- Every consumer of `src/storage/technical_config_storage.ts`: `src/initial_route.ts`, `src/model_selection_hotkey.ts`, `src/pages/technical_config_page.ts`, `src/pages/prompt_box.ts`, `src/pages/conversation_page.ts`, `src/pages/onboarding/meet_otis_step.ts`, `src/conversation_history/sort_conversation_flow.ts`, `src/otis/conversation_turn.ts`, `src/otis/run_otis_turn.ts`, `src/otis/ruse_generator_flow.ts`, `src/anthropic/side_call.ts`, `src/anthropic/anthropic_client_seam.ts`, `src/backup/persistence_sweep.ts`, `src/dev/model_listing_console_helper.ts`, and the type-only `src/otis/otis_prompt_assembler.ts`. None changes: every export keeps its name, its parameters, and its return type, `anthropic_api_key_storage_key` stays exported, and `Cache_TTL` is untouched.
- The four permanently raw importers of `src/storage/indexed_db.ts`: `src/diagnostics/browser_log_store.ts`, `src/backup/persistence_sweep.ts`, `src/dev/notebook_dump_console_helper.ts`, and `src/dev/meeting_dump_console_helper.ts`. None changes, and none imports the helper this step deletes.
- The five catch sites named under "The halt" in the master plan: the `try` around `execute_pending_turn` in `handle_send` in `src/pages/prompt_box.ts`; the initial-load catch, the `submit_new_turn` catch, and the `run_pending_turn` catch in `src/pages/onboarding/meet_otis_step.ts`; the catch in `resume_unfinished_turn` in `src/pages/conversation_page.ts`. Confirmed below under "The catch sites". The narrow `try` H2 added around `append_turn_to_conversation` in `handle_send` is not widened.
- `src/storage_failure_halt.ts`, `src/storage_failure_notice.ts`, `src/initial_route.ts`, `src/pages/users_page.ts`, `src/pages/home_page.ts`, `src/pages/conversation_page.ts`, `src/otis/conversation_turn.ts`, `src/otis/notebook_tools.ts`, `src/otis/otis_user_context.ts`, `src/conversation_history/conversation_history_write_tools.ts` — unchanged. The halt is installed and worded by Step 1 and is used as it stands; no catch is added anywhere.
- `src/backup/` — `persistence_sweep.ts` enumerates the object stores and the prefixed localStorage keys at runtime and picks these stores and entries up without naming them; `backup_archive.ts` walks their records generically and externalises the custom style's `image_blob`. Step 6 touches `restore_backup.ts`, not this step.
- `src/diagnostics/` — the separate `thinking_machines_log` database and the `otis_logging_enabled` flag stay raw and permanently allowlisted.
- `src/dev/` — the reset helper, the two dump helpers, the console helpers, and the gallery stay raw and permanently allowlisted.
- `package.json`, `vite.config.ts`, `tsconfig.json` — no dependency, no alias, no test configuration change.
- `documentation/` — Step 7 owns every documentation change. See Documentation below.
- `Status.md` and `documentation/roadmap_and_milestones.md` — the session model's, never an agent's.

### The order and the passes

One implementation pass, one `tsc` at its end, then one test pass. The implementer works the eight files in this order:

1. `src/storage/conversation_category_store.ts`
2. `src/storage/custom_style_store.ts`
3. `src/storage/notebook_store.ts`
4. `src/storage/meeting_store.ts`
5. `src/storage/tool_result_store.ts`
6. `src/storage/technical_config_storage.ts`
7. `src/storage/user_database_deletion.ts`
8. `src/storage/indexed_db.ts`

Two ordering constraints live in the code, and the order above is the only thing they require. `src/storage/indexed_db.ts` can lose `run_multi_store_write_transaction` only after `src/storage/user_database_deletion.ts` stops importing it, so it is last. `src/storage/user_database_deletion.ts` needs `delete_tool_results_of_turns` and `validate_stored_conversation` from `src/storage/conversation_store.ts`, which Step 3 already finished, so it has no dependency on the five stores above it and sits before the schema module only. The first five are ordered by how much of the seam each one exercises, so a mistake in the smallest surfaces first: the category store uses the index read, the put, and the mutate; the custom style store adds the `Blob` block and the keyed delete; the notebook store adds `create`; the meeting store adds the compound key, a nested validator, and a logical absence; the tool result store adds the constructed union and the handle.

`noUnusedLocals` is on in `tsconfig.json`, so every import a file stops using must go in the same edit as the code that used it; a file left half-moved does not compile.

A gate per store would mean seven `tsc` runs and seven partial test runs, and it would buy nothing: no store's change can break another's compile, because no store imports another except through the two links named above.

### `src/storage/conversation_category_store.ts`

#### Imports

```ts
import { compare_by_created_at } from "./conversation_store";
import {
  conversation_categories_by_user_index_name,
  conversation_categories_store_name,
} from "./indexed_db";
import { mutate_record, put_record, read_records_by_index_key } from "./seam/database_seam";
import {
  expect_non_empty_string,
  expect_object,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";
```

The imports of `await_request`, `open_thinking_machines_database`, and `run_write_transaction` go. The import of `compare_by_created_at` stays, as the master plan requires; it is a pure comparator and is untouched.

#### The interface and its comment

`Stored_conversation_category` keeps its four fields and the comment above it about one level, no nesting, no description. It explains a design decision the code cannot show.

#### The validator

```ts
export const validate_stored_conversation_category: Record_validator<Stored_conversation_category> = (
  value,
  field_path_prefix = "",
) => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  return {
    category_id: expect_non_empty_string(record.category_id, join_field_path(field_path_prefix, "category_id")),
    user_id: expect_non_empty_string(record.user_id, join_field_path(field_path_prefix, "user_id")),
    name: expect_non_empty_string(record.name, join_field_path(field_path_prefix, "name")),
    created_at: expect_non_empty_string(record.created_at, join_field_path(field_path_prefix, "created_at")),
  };
};
```

The type declares no optional field and no literal union, so the absent-optional spread pattern and `expect_one_of` have nothing to apply to here.

#### The logical-absence error

```ts
export class Category_absent_error extends Error {
  readonly category_id: string;

  constructor(parts: { category_id: string; operation: string }) {
    super(`The category "${parts.category_id}" is no longer in storage, so ${parts.operation} wrote nothing.`);
    this.name = "Category_absent_error";
    this.category_id = parts.category_id;
  }
}
```

It does not extend `Storage_failure` and does not go through `report_storage_failure`, so it never halts the application. `operation` is the exported function's own name, passed by the function that raises, exactly as `Conversation_absent_error` and `Turn_absent_error` take it in `src/storage/conversation_store.ts`.

#### The three operations

```ts
// Creation order, oldest first.
export async function read_categories_for_user(user_id: string): Promise<Stored_conversation_category[]> {
  const categories = await read_records_by_index_key({
    store_name: conversation_categories_store_name,
    index_name: conversation_categories_by_user_index_name,
    index_key: user_id,
    validate: validate_stored_conversation_category,
  });
  return categories.sort(compare_by_created_at);
}

// Uniqueness of the name per user is the caller's duty through find_category_by_name; the store writes what it is given.
export async function create_category(user_id: string, name: string): Promise<Stored_conversation_category> {
  const category: Stored_conversation_category = {
    category_id: crypto.randomUUID(),
    user_id,
    name: normalise_category_name(name),
    created_at: new Date().toISOString(),
  };
  await put_record({
    store_name: conversation_categories_store_name,
    record: category,
    validate: validate_stored_conversation_category,
  });
  return category;
}

export async function rename_category(category_id: string, name: string): Promise<void> {
  const outcome = await mutate_record({
    store_name: conversation_categories_store_name,
    key: category_id,
    validate: validate_stored_conversation_category,
    change: (category) => {
      const next_name = normalise_category_name(name);
      if (category.name === next_name) return "unchanged";
      category.name = next_name;
      return "changed";
    },
  });
  if (outcome === "absent") throw new Category_absent_error({ category_id, operation: "rename_category" });
}
```

The seam checks the index key and wraps it in `IDBKeyRange.only`, so `read_categories_for_user("")` raises a `Storage_failure` instead of returning every user's categories. That is one of the two cross-user read paths this step closes. `create_category` returns the same object it put, as today, and the seam validates it before the put, so a blank name is refused rather than stored. The change in `rename_category` edits the category the validator constructed, in place, because that is the object the seam re-validates and puts.

`find_category_by_name`, `normalise_category_name`, and `comparable_category_name` keep their bodies and their doc comment word for word.

### `src/storage/custom_style_store.ts`

#### Imports

```ts
import { custom_styles_by_user_index_name, custom_styles_store_name } from "./indexed_db";
import { delete_record, put_record, read_records_by_index_key } from "./seam/database_seam";
import {
  expect_blob,
  expect_non_empty_string,
  expect_object,
  expect_string,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";
```

#### The interface, its comment, and the two pure builders

`Stored_custom_style` keeps its seven fields and the doc comment above it about the Blob riding in the record and the settings staying the world's flat engine object. `mint_style_id` and `build_custom_style_record` are untouched.

#### The validator

```ts
export const validate_stored_custom_style: Record_validator<Stored_custom_style> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  return {
    style_id: expect_non_empty_string(record.style_id, join_field_path(field_path_prefix, "style_id")),
    user_id: expect_non_empty_string(record.user_id, join_field_path(field_path_prefix, "user_id")),
    world_id: expect_non_empty_string(record.world_id, join_field_path(field_path_prefix, "world_id")),
    display_name: expect_string(record.display_name, join_field_path(field_path_prefix, "display_name")),
    created_at: expect_non_empty_string(record.created_at, join_field_path(field_path_prefix, "created_at")),
    image_blob: expect_blob(record.image_blob, join_field_path(field_path_prefix, "image_blob")),
    settings: expect_object(record.settings, join_field_path(field_path_prefix, "settings")),
  };
};
```

`expect_blob` is the `instanceof Blob` check the master plan names, and it is the one block in the seam no other store uses yet. `expect_object` returns `Record<string, unknown>`, which is assignable to the declared `object`, so `settings` needs no cast.

#### The three operations

```ts
export async function read_custom_styles_for_user(user_id: string): Promise<Stored_custom_style[]> {
  return read_records_by_index_key({
    store_name: custom_styles_store_name,
    index_name: custom_styles_by_user_index_name,
    index_key: user_id,
    validate: validate_stored_custom_style,
  });
}

export async function put_custom_style(record: Stored_custom_style): Promise<void> {
  await put_record({ store_name: custom_styles_store_name, record, validate: validate_stored_custom_style });
}

export async function delete_custom_style_record(style_id: string): Promise<void> {
  await delete_record({ store_name: custom_styles_store_name, key: style_id });
}
```

`read_custom_styles_for_user("")` now raises a `Storage_failure`; that is the second cross-user read path closed. `delete_custom_style_record("")` raises as well, because the seam checks every key; a `style_id` that is simply not in the store is a value, and the delete resolves.

#### L3 after this step

`load_custom_styles_for_user` in `src/thinking_visuals/custom_styles.ts` awaits `read_custom_styles_for_user` and only then replaces the held items and revokes the previous image URLs, so a raise leaves the cache exactly as it was and no substitute is projected onto the shelf. `load_custom_styles_for_current_user` resolves its user through `resolve_custom_style_user_id` in `src/thinking_visuals/custom_style_user.ts`, which answers `read_current_user_id()` or the gallery stand-in, so the id handed to the read is non-empty unless the current-user pointer itself holds the empty string, which no writer produces. `src/main.ts` starts the load with `void` inside its boot `try`; `void` does not await, so the rejection is not caught there and the promise rejects on its own. The order of effects is settled: the seam calls the halt handler before it throws, the handler in `src/storage_failure_halt.ts` renders `render_storage_failure_notice` on the application root, and the unhandled rejection is then logged by `install_uncaught_error_logging`. Because `navigate(determine_initial_route())` runs synchronously after the `void` call and the read resolves later, the root already has children when the handler runs, so the notice carries the mid-session wording. Neither `src/main.ts` nor `src/thinking_visuals/custom_styles.ts` changes, and the shelf can no longer state that no saved styles exist when the read failed, because the application is replaced instead. That is L3 as the master plan words it.

### `src/storage/notebook_store.ts`

#### The whole module

```ts
import { notebooks_store_name } from "./indexed_db";
import { mutate_record, read_record, type Record_change_answer } from "./seam/database_seam";
import {
  expect_non_empty_string,
  expect_object,
  expect_string,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";

export interface Stored_notebook {
  user_id: string;
  pages: Record<string, string>;
}

export const validate_stored_notebook: Record_validator<Stored_notebook> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const pages_path = join_field_path(field_path_prefix, "pages");
  return {
    user_id: expect_non_empty_string(record.user_id, join_field_path(field_path_prefix, "user_id")),
    pages: Object.fromEntries(
      Object.entries(expect_object(record.pages, pages_path)).map(
        ([page_title, markdown]): [string, string] => [
          page_title,
          expect_string(markdown, join_field_path(pages_path, page_title)),
        ],
      ),
    ),
  };
};

export async function read_notebook(user_id: string): Promise<Stored_notebook | null> {
  return read_record({ store_name: notebooks_store_name, key: user_id, validate: validate_stored_notebook });
}

export async function write_notebook_page(
  user_id: string,
  page_title: string,
  markdown: string,
): Promise<void> {
  await update_notebook(user_id, (notebook) => {
    if (notebook.pages[page_title] === markdown) return "unchanged";
    notebook.pages[page_title] = markdown;
    return "changed";
  });
}

export async function delete_notebook_page(user_id: string, page_title: string): Promise<void> {
  await update_notebook(user_id, (notebook) => {
    if (!Object.prototype.hasOwnProperty.call(notebook.pages, page_title)) return "unchanged";
    delete notebook.pages[page_title];
    return "changed";
  });
}

// The notebook the change receives is the object the seam re-validates and puts, so a change edits it in place rather than handing back a new one. Get and put share one transaction, so two writes in flight cannot lose a page, and the create callback covers the first page of a user who has no record yet.
async function update_notebook(
  user_id: string,
  change: (notebook: Stored_notebook) => Record_change_answer,
): Promise<void> {
  await mutate_record({
    store_name: notebooks_store_name,
    key: user_id,
    validate: validate_stored_notebook,
    create: () => ({ user_id, pages: {} }),
    change,
  });
}
```

This is L2 closed. The `?? null` in `read_notebook` goes: the seam returns `null` for an absent record and raises for an unreadable one. The `?? { user_id, pages: {} }` and the second database open go with the old `update_notebook`; the record is built by the seam's `create` callback inside the same transaction as the put.

Deleting a page that is not in the notebook answers `unchanged`, so nothing is written and nothing raises — decision 7. Deleting a page for a user with no notebook record at all takes the seam's `create` path, which writes whatever `create` built regardless of the change's answer, so it stores an empty notebook record and reports `created`; that is exactly what today's `update_notebook` does with its `?? { user_id, pages: {} }` and the following put, and it is unreachable from the tools, because `create_notebook_dispatch` reads the notebook first and returns an error result for a page that is not there.

`write_notebook_page` answers `unchanged` when the page already holds that exact markdown, which keeps a repeated write from rewriting the record. A page that does not exist yet compares as `undefined` against the markdown, so the first write of an empty page — the effect `notebook_create_page` produces — still lands.

### `src/storage/meeting_store.ts`

#### Imports

```ts
import type { Message_param } from "../anthropic/anthropic_types";
import { meetings_store_name } from "./indexed_db";
import { mutate_record, read_record, type Record_change_answer } from "./seam/database_seam";
import {
  expect_array,
  expect_boolean,
  expect_non_empty_string,
  expect_object,
  expect_one_of,
  expect_optional_array,
  expect_string,
  expectation_allowing_absence,
  expectation_allowing_null,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";
```

#### The types and their comments

`Meeting_kind`, `Stored_meeting_turn`, and `Stored_meeting` keep their shapes. The comment on `Stored_meeting_turn.messages` about the field being absent until the turn's reply is stored stays word for word: it states a persisted semantic. `build_meeting_turn_record` is untouched.

One module-level list carries the allowed kinds, typed against the union so `tsc` checks each entry:

```ts
const meeting_kinds: readonly Meeting_kind[] = ["meet_otis"];
```

#### The validators

```ts
export const validate_stored_meeting_turn: Record_validator<Stored_meeting_turn> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const messages = expect_optional_array(record.messages, join_field_path(field_path_prefix, "messages")) as
    | Message_param[]
    | undefined;
  const message_id = expectation_allowing_absence(expectation_allowing_null(expect_string))(
    record.message_id,
    join_field_path(field_path_prefix, "message_id"),
  );
  return {
    turn_id: expect_non_empty_string(record.turn_id, join_field_path(field_path_prefix, "turn_id")),
    user_message: expect_string(record.user_message, join_field_path(field_path_prefix, "user_message")),
    wraps: expect_boolean(record.wraps, join_field_path(field_path_prefix, "wraps")),
    created_at: expect_non_empty_string(record.created_at, join_field_path(field_path_prefix, "created_at")),
    // An optional field is added only when the stored record carries it: the seam's mutate puts the object this function builds, so a key written here holding undefined would become an own property of the stored record and would change the persisted shape on every write.
    ...(messages === undefined ? {} : { messages }),
    ...(message_id === undefined ? {} : { message_id }),
  };
};

export const validate_stored_meeting: Record_validator<Stored_meeting> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const turns_path = join_field_path(field_path_prefix, "turns");
  return {
    user_id: expect_non_empty_string(record.user_id, join_field_path(field_path_prefix, "user_id")),
    meeting_kind: expect_one_of(record.meeting_kind, meeting_kinds, join_field_path(field_path_prefix, "meeting_kind")),
    wrapped: expect_boolean(record.wrapped, join_field_path(field_path_prefix, "wrapped")),
    created_at: expect_non_empty_string(record.created_at, join_field_path(field_path_prefix, "created_at")),
    turns: expect_array(record.turns, turns_path).map((turn, index) =>
      validate_stored_meeting_turn(turn, `${turns_path}[${index}]`),
    ),
  };
};
```

`messages` is validated by container only, as the master plan fixes, and cast to `Message_param[]`; that cast names no `Stored_` type and does not reach the boundary test. `message_id` is `string | null | undefined`, so a stored `null` survives as an own property holding `null` while an absent field stays absent. The nested prefix is what makes a failure inside a turn name its position: the seam calls `validate_stored_meeting` with no prefix, the meeting calls `validate_stored_meeting_turn` with `turns[0]`, and a missing `turn_id` there raises a `Record_validation_error` whose `field_path` is `turns[0].turn_id`, which the seam composes into `the record ["<user_id>", "meet_otis"] in store "meetings", field "turns[0].turn_id"`.

#### The logical-absence error

```ts
export class Meeting_turn_absent_error extends Error {
  readonly user_id: string;
  readonly meeting_kind: Meeting_kind;
  readonly turn_id: string;

  constructor(parts: { user_id: string; meeting_kind: Meeting_kind; turn_id: string; operation: string }) {
    super(
      `The turn "${parts.turn_id}" is no longer in the "${parts.meeting_kind}" meeting of the user "${parts.user_id}", so ${parts.operation} wrote nothing.`,
    );
    this.name = "Meeting_turn_absent_error";
    this.user_id = parts.user_id;
    this.meeting_kind = parts.meeting_kind;
    this.turn_id = parts.turn_id;
  }
}
```

#### The read, the two writers, and the mutate

```ts
export async function read_meeting(
  user_id: string,
  meeting_kind: Meeting_kind,
): Promise<Stored_meeting | null> {
  return read_record({
    store_name: meetings_store_name,
    key: [user_id, meeting_kind],
    validate: validate_stored_meeting,
  });
}

export async function append_meeting_turn(
  user_id: string,
  meeting_kind: Meeting_kind,
  turn: Stored_meeting_turn,
): Promise<void> {
  await mutate_meeting(user_id, meeting_kind, (meeting) => {
    meeting.turns.push(turn);
    return "changed";
  });
}

// The wrapped flag and the closing reply are set in a single mutate call so both commit in one transaction.
// Setting them separately would allow a reload to land between the two writes, leaving the closing reply visible while the meeting still appears open.
export async function store_meeting_reply(
  user_id: string,
  meeting_kind: Meeting_kind,
  turn_id: string,
  parts: { messages: Message_param[]; message_id: string | null },
  wraps_meeting: boolean = false,
): Promise<void> {
  await mutate_meeting(user_id, meeting_kind, (meeting) => {
    const turn = meeting.turns.find((candidate) => candidate.turn_id === turn_id);
    if (!turn) {
      throw new Meeting_turn_absent_error({ user_id, meeting_kind, turn_id, operation: "store_meeting_reply" });
    }
    turn.messages = parts.messages;
    turn.message_id = parts.message_id;
    if (wraps_meeting) {
      meeting.wrapped = true;
    }
    return "changed";
  });
}

// The meeting the change receives is the object the seam re-validates and puts, so a change edits it in place rather than handing back a new one. The create callback covers the first turn of a meeting, which is written before any record for it exists.
async function mutate_meeting(
  user_id: string,
  meeting_kind: Meeting_kind,
  change: (meeting: Stored_meeting) => Record_change_answer,
): Promise<void> {
  await mutate_record({
    store_name: meetings_store_name,
    key: [user_id, meeting_kind],
    validate: validate_stored_meeting,
    create: () => ({
      user_id,
      meeting_kind,
      wrapped: false,
      created_at: new Date().toISOString(),
      turns: [],
    }),
    change,
  });
}
```

The `create` callback builds the same initial record the current `mutate_meeting` builds with its `??`, with the same five fields and the same `new Date().toISOString()`. `append_meeting_turn` pushes the caller's own turn object, as `append_turn_to_conversation` does in the conversation store; the seam re-validates the whole meeting before the put, so a turn that does not satisfy `validate_stored_meeting_turn` is refused rather than written.

Because `mutate_meeting` always passes `create`, the seam never reports `absent` for this store. `store_meeting_reply` for a user with no meeting record therefore runs its change on the freshly created empty meeting, finds no turn, and throws; the throw happens inside the seam's continuation wrapper, so the transaction aborts and the empty meeting is not written either. `read_meeting` keeps returning `null` for an absent record, which is what `initialize_meet_otis_step` reads through `stored_meeting?.turns ?? []`.

### `src/storage/tool_result_store.ts`

#### Imports

```ts
import { tool_results_by_turn_index_name, tool_results_store_name } from "./indexed_db";
import { run_storage_transaction } from "./seam/database_seam";
import {
  expect_non_empty_string,
  expect_object,
  expect_one_of,
  expect_optional_string,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";
```

The imports of `await_request`, `open_thinking_machines_database`, and `run_write_transaction` go.

#### The types and their comments

`Stored_tool_result_outcome` and `Stored_tool_result` keep their shapes and the two comments above `Stored_tool_result` about what the record is for and about the key being the model's own `tool_use_id`. `to_stored_tool_results` is untouched and stays pure.

One module-level list carries the discriminants:

```ts
const stored_tool_result_outcomes: readonly Stored_tool_result_outcome["outcome"][] = ["ok", "error"];
```

#### The validators

```ts
export const validate_stored_tool_result_outcome: Record_validator<Stored_tool_result_outcome> = (
  value,
  field_path_prefix = "",
) => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const outcome = expect_one_of(
    record.outcome,
    stored_tool_result_outcomes,
    join_field_path(field_path_prefix, "outcome"),
  );
  switch (outcome) {
    case "ok":
      return { outcome, record: expect_object(record.record, join_field_path(field_path_prefix, "record")) };
    default: {
      const status = expect_optional_string(record.status, join_field_path(field_path_prefix, "status"));
      const detail = expect_optional_string(record.detail, join_field_path(field_path_prefix, "detail"));
      return {
        outcome,
        // An optional field is added only when the stored record carries it: the seam puts the object this function builds, so a key written here holding undefined would become an own property of the stored record and would change the persisted shape on every write.
        ...(status === undefined ? {} : { status }),
        ...(detail === undefined ? {} : { detail }),
      };
    }
  }
};

export const validate_stored_tool_result: Record_validator<Stored_tool_result> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  return {
    turn_id: expect_non_empty_string(record.turn_id, join_field_path(field_path_prefix, "turn_id")),
    tool_use_id: expect_non_empty_string(record.tool_use_id, join_field_path(field_path_prefix, "tool_use_id")),
    tool_name: expect_non_empty_string(record.tool_name, join_field_path(field_path_prefix, "tool_name")),
    result: validate_stored_tool_result_outcome(record.result, join_field_path(field_path_prefix, "result")),
  };
};
```

The union is constructed arm by arm, with the error arm in `default`, so a third arm added to `Stored_tool_result_outcome` narrows `outcome` in that branch to something the constructed object no longer fits and fails `tsc` inside the validator. The nested prefix makes a failure name its position: a damaged discriminant reports `field "result.outcome"`, a missing `record` reports `field "result.record"`.

#### The write and the read

```ts
export async function write_tool_results_for_turn(
  turn_id: string,
  entries: Array<{ tool_use_id: string; tool_name: string; result: Stored_tool_result_outcome }>,
): Promise<void> {
  const records = to_stored_tool_results(turn_id, entries);
  if (records.length === 0) return;
  await run_storage_transaction({
    store_names: [tool_results_store_name],
    operate: (handle) => {
      for (const record of records) {
        handle.put_record({ store_name: tool_results_store_name, record, validate: validate_stored_tool_result });
      }
    },
  });
}

export async function read_tool_results_for_turns(
  turn_ids: string[],
): Promise<Map<string, Stored_tool_result[]>> {
  const by_turn = new Map<string, Stored_tool_result[]>();
  if (turn_ids.length === 0) return by_turn;
  await run_storage_transaction({
    store_names: [tool_results_store_name],
    // One transaction for the whole list: every request is issued before any continuation runs, so the map holds one point in time and the database is opened once however many turns are asked for.
    operate: (handle) => {
      for (const turn_id of turn_ids) {
        handle.get_records_by_index_key({
          store_name: tool_results_store_name,
          index_name: tool_results_by_turn_index_name,
          index_key: turn_id,
          validate: validate_stored_tool_result,
          receive_records: (rows) => {
            if (rows.length > 0) by_turn.set(turn_id, rows);
          },
        });
      }
    },
  });
  return by_turn;
}
```

The write puts every record in one transaction, as the master plan requires. The handle validates each record before it issues its put, and it does so inside `operate`, so a record that fails its validator throws out of `operate`, the seam aborts the transaction, and the puts already issued are rolled back: the whole set lands or none of it does. The read keeps the empty-list early return, so no transaction is opened for a conversation with no complete turns, and it keeps the map's meaning — a turn with no rows is absent from the map rather than present with an empty list — which is what `tool_results_by_turn.get(turn.turn_id) ?? []` in `src/pages/conversation_page.ts` reads. The comment above the old `requests` array, which explained the synchronous issuing against the old promise-based loop, goes with that loop; the new comment states the two reasons this read is one transaction.

### `src/storage/user_database_deletion.ts`

#### The whole module

```ts
import { delete_tool_results_of_turns, validate_stored_conversation } from "./conversation_store";
import {
  conversation_categories_by_user_index_name,
  conversation_categories_store_name,
  conversations_by_user_index_name,
  conversations_store_name,
  custom_styles_by_user_index_name,
  custom_styles_store_name,
  meetings_store_name,
  notebooks_store_name,
  person_information_store_name,
  tool_results_store_name,
} from "./indexed_db";
import { run_storage_transaction } from "./seam/database_seam";

const user_database_store_names = [
  conversations_store_name,
  conversation_categories_store_name,
  tool_results_store_name,
  notebooks_store_name,
  person_information_store_name,
  meetings_store_name,
  custom_styles_store_name,
];

// The one multi-store transaction that removes a user's rows from every store keyed by user.
export async function delete_user_database_records(user_id: string): Promise<void> {
  await run_storage_transaction({
    store_names: user_database_store_names,
    operate: (handle) => {
      handle.get_records_by_index_key({
        store_name: conversations_store_name,
        index_name: conversations_by_user_index_name,
        index_key: user_id,
        validate: validate_stored_conversation,
        receive_records: (conversations) => {
          // No category counting: every conversation of the user goes, and every category of the user goes with it below.
          for (const conversation of conversations) {
            handle.delete_record({ store_name: conversations_store_name, key: conversation.conversation_id });
            delete_tool_results_of_turns(
              handle,
              conversation.turns.map((turn) => turn.turn_id),
            );
          }
        },
      });

      handle.get_primary_keys_by_index_key({
        store_name: conversation_categories_store_name,
        index_name: conversation_categories_by_user_index_name,
        index_key: user_id,
        receive_keys: (keys) => {
          for (const key of keys) handle.delete_record({ store_name: conversation_categories_store_name, key });
        },
      });

      handle.get_primary_keys_by_index_key({
        store_name: custom_styles_store_name,
        index_name: custom_styles_by_user_index_name,
        index_key: user_id,
        receive_keys: (keys) => {
          for (const key of keys) handle.delete_record({ store_name: custom_styles_store_name, key });
        },
      });

      // A delete of a key that is not there is a value and not an error, so a user without one of these needs no guard.
      handle.delete_record({ store_name: notebooks_store_name, key: user_id });
      handle.delete_record({ store_name: person_information_store_name, key: user_id });
      // The prefix delete's precondition holds here: the only key component after the prefix is meeting_kind, which is a string.
      handle.delete_records_with_key_prefix({ store_name: meetings_store_name, key_prefix: [user_id] });
    },
  });
}
```

`assert_usable_user_id` and the two-line comment above it go. The seam's own key check replaces them: the first operation the handle issues is the conversations index read, whose `assert_usable_storage_key` reports a `Storage_failure` for an empty or otherwise unusable id and throws before any request is issued. The throw leaves `operate`, the seam records it, aborts the transaction, and rejects with that failure, so nothing is written and nothing is deleted — the property the old guard provided by refusing before the database was opened, now provided by the seam inside the transaction it aborts. The halt handler is called once before the throw, so the notice replaces the application.

The private copy `delete_tool_results_of_turns_in_transaction` and its comment go with the raw code they belonged to; the module now calls `delete_tool_results_of_turns` from the conversation store, which takes the handle. The `import type { Stored_conversation }` goes: `receive_records` is contextually typed from `validate_stored_conversation`. `open_thinking_machines_database`, `run_multi_store_write_transaction`, and `tool_results_by_turn_index_name` are no longer imported, and the module names no `IDB*` type, no `IDBKeyRange`, and no `as Stored_` cast.

Every conversation of the user runs through `validate_stored_conversation` on the way out of the seam, so a conversation whose record is damaged raises a `Storage_failure` from the read and aborts the deletion with nothing written. That is the halt rule applied to a deletion: the rows to delete are computed from the records, and a record that cannot be read cannot be the basis of a delete.

The ordering inside the transaction is the same as today's: each request is issued in `operate` or from a previous request's continuation, so the transaction always has a request pending and cannot commit part way through.

### `src/storage/technical_config_storage.ts`

#### Imports

```ts
import {
  otis_model,
  otis_reasoning_effort,
  selectable_otis_model_ids,
  selectable_reasoning_efforts,
  type Online_model_id,
  type Otis_reasoning_effort,
} from "../anthropic/anthropic_models";
import type { Cache_control } from "../anthropic/anthropic_types";
import { read_string_entry, remove_entry, write_string_entry } from "./seam/local_storage_seam";
```

#### The bodies

Every key constant, the `Cache_TTL` type and its doc comment, and every comment in the file stay word for word. Only the raw calls change, each to the seam's string operation on `area: "local_storage"`.

```ts
export function read_stored_api_key(): string | null {
  return read_string_entry({ area: "local_storage", key: anthropic_api_key_storage_key });
}

export function write_stored_api_key(api_key: string): void {
  write_string_entry({ area: "local_storage", key: anthropic_api_key_storage_key, value: api_key });
}

export function clear_stored_api_key(): void {
  remove_entry({ area: "local_storage", key: anthropic_api_key_storage_key });
}

// Enabled by default, matching prompt caching's previous always-on behavior.
export function read_cache_enabled(): boolean {
  return read_string_entry({ area: "local_storage", key: cache_enabled_storage_key }) !== "false";
}

// Independent of cache_TTL's storage entry, so toggling this can never disturb the configured TTL.
export function write_cache_enabled(cache_enabled: boolean): void {
  write_string_entry({ area: "local_storage", key: cache_enabled_storage_key, value: String(cache_enabled) });
}

// 1h by default, matching prompt caching's previous hard-coded TTL.
export function read_cache_TTL(): Cache_TTL {
  return read_string_entry({ area: "local_storage", key: cache_TTL_storage_key }) === "5m" ? "5m" : "1h";
}

// Independent of cache_enabled's storage entry, so this can be set while caching is disabled.
export function write_cache_TTL(cache_TTL: Cache_TTL): void {
  write_string_entry({ area: "local_storage", key: cache_TTL_storage_key, value: cache_TTL });
}

// Falls back to otis_model on an empty store, on a value written by an older build, or on a hand-edited one.
export function read_selected_otis_model(): Online_model_id {
  const stored = read_string_entry({ area: "local_storage", key: otis_model_storage_key });
  return (selectable_otis_model_ids as readonly string[]).includes(stored ?? "")
    ? (stored as Online_model_id)
    : otis_model;
}

export function write_selected_otis_model(model: Online_model_id): void {
  write_string_entry({ area: "local_storage", key: otis_model_storage_key, value: model });
}

// Falls back to otis_reasoning_effort on an empty store, on a value written by an older build, or on a hand-edited one.
export function read_selected_reasoning_effort(): Otis_reasoning_effort {
  const stored = read_string_entry({ area: "local_storage", key: otis_reasoning_effort_storage_key });
  return (selectable_reasoning_efforts as readonly string[]).includes(stored ?? "")
    ? (stored as Otis_reasoning_effort)
    : otis_reasoning_effort;
}

export function write_selected_reasoning_effort(effort: Otis_reasoning_effort): void {
  write_string_entry({ area: "local_storage", key: otis_reasoning_effort_storage_key, value: effort });
}

// Absent reads as false: the section stays hidden until the hotkey has revealed it at least once.
export function read_model_selection_revealed(): boolean {
  return read_string_entry({ area: "local_storage", key: model_selection_revealed_storage_key }) === "true";
}

export function write_model_selection_revealed(revealed: boolean): void {
  write_string_entry({ area: "local_storage", key: model_selection_revealed_storage_key, value: String(revealed) });
}
```

The validate-and-fall-back reads keep their comparison logic exactly, as the master plan requires: these are per-install settings with a legitimate default, the fallback is never written back, and the two casts `stored as Online_model_id` and `stored as Otis_reasoning_effort` are guarded by the `includes` check that precedes them. Neither is an `as Stored_` cast, so neither reaches the boundary test. `read_string_entry` returns `string | null`, the same as the raw `getItem` it replaces, so every comparison, every `?? ""`, and every return type is unchanged. No entry in this module is validated and none can raise: the seam's string operations check only that the key is not the empty string, and every key here is a non-empty module constant.

### `src/storage/indexed_db.ts`

One deletion, nothing else. `run_multi_store_write_transaction` and the comment above it go, because after this step no module in `src/` imports it. `run_write_transaction` and its comment stay word for word, because `write_entry` in `src/diagnostics/browser_log_store.ts` still calls it for the separate log database, and `await_request` stays for that module, for `read_all_object_stores` in `src/backup/persistence_sweep.ts`, and for the two dev dump helpers. The schema, the version constant, `open_thinking_machines_database`, and every store and index name constant are untouched, and the module stays on the boundary allowlist as the schema module.

### Documentation

No file under `documentation/` changes in this step. The master plan assigns every documentation change to Step 7.

Three statements worth carrying into Step 7's list, none corrected here. `documentation/platform/data_and_storage.md` describes `run_write_transaction` and `run_multi_store_write_transaction` in its IndexedDB section; after this step the second no longer exists and the first serves the diagnostics log database only, so that paragraph becomes the seam section Step 7 already plans. Its "Unreadable stored data" section lists the data the rule covers — the user records, conversations, conversation categories, notebooks, person information, meetings, custom styles, and session state — and after this step every one of them is on the seam, so the section becomes true of the code rather than only of the intent; the usage records are still outside and stay so until Step 6. `documentation/otis/notebook.md` states that dispatch is sequential across a tool round, so two writes to the notebook in one round cannot race; that stays true and is now also guaranteed by the store, since the get and the put share one transaction.

Two statements stay accurate and need no work at all: `documentation/platform/data_and_storage.md` on the user deletion removing the user's rows in every store keyed by user in one transaction, and `documentation/experience/conversation_history.md` on `read_categories_for_user` returning creation order, oldest first.

`Status.md` and `documentation/roadmap_and_milestones.md` are updated by the session model, never by an agent.

### Tests

This section is the test agent's whole specification. The test agent writes the tests from it and from the new code, and reports a test that fails against the code as a finding rather than changing the source.

#### The harness, shared by the six database test files

`tests/storage/conversation_store.test.ts` and `tests/storage/person_information_store.test.ts` are the reference files for the harness and are not changed; the test agent reads them for its shape. Per database test file:

- `import "fake-indexeddb/auto";` is the file's first line. It is never added to a global setup.
- `describe`, `it`, `expect`, `beforeEach`, and `afterEach` are imported from `vitest` explicitly.
- Source is imported through the `@src` alias: the store under test, `@src/storage/indexed_db` for `open_thinking_machines_database` and the store and index name constants, and `@src/storage/seam/storage_failure` for `Storage_failure`, `register_storage_failure_handler`, and `clear_storage_failure_handler`.
- `reset_database` deletes `thinking_machines` through `indexedDB.deleteDatabase`, resolving on `onsuccess` and on `onblocked`, and runs in `beforeEach` before every case.
- A raw put helper opens the database through `open_thinking_machines_database`, puts one record into a named store in a `readwrite` transaction, resolves on the transaction's `oncomplete`, and closes the database. It seeds records the store's own writers could not produce, including malformed ones.
- A raw get helper and a raw get-all helper on the same pattern return records as they lie, so a case can assert on `Object.keys` and on what survived a deletion.
- A counting halt handler is registered in `beforeEach` through `register_storage_failure_handler` and cleared in `afterEach` through `clear_storage_failure_handler`. Every corruption case asserts its call count.

Where a case has to hand a deliberately malformed value to a typed function, the test builds the value as `unknown` and casts at the call site; that is allowed in a test file and reaches no source module.

#### `tests/storage/conversation_category_store.test.ts` — extended

The existing pure cases for `find_category_by_name` and `normalise_category_name` stay as they are, with their local `category` helper building `{ category_id, user_id: "u1", name, created_at }`; neither function reads `indexedDB`. The file gains the harness above and imports `create_category`, `rename_category`, `read_categories_for_user`, `validate_stored_conversation_category`, and `Category_absent_error`.

Seeding shape: `{ category_id, user_id, name, created_at }`.

- `read_categories_for_user("u1")` equals the empty list when nothing is stored, and the halt handler was not called.
- `create_category("u1", "  Deep   Space ")` resolves to a record whose `name` equals `"Deep Space"`, `read_categories_for_user("u1")` gives back one record equal to it, and `Object.keys` of the raw record, sorted, equals `["category_id", "created_at", "name", "user_id"]`.
- `read_categories_for_user` returns one user's categories only and in creation order: seed three categories, two for `"u1"` with `created_at` out of order and one for `"u2"`, and assert the result is the two `"u1"` records oldest first and never the `"u2"` one.
- `read_categories_for_user("")` rejects with an instance of `Storage_failure`, the halt handler was called exactly once, and nothing is returned. This is the cross-user path closed.
- Corruption, one case each, seeded as the only record for `"u1"`, each asserting that `read_categories_for_user("u1")` rejects with a `Storage_failure` whose message contains the named field path, that the handler was called exactly once, and that a raw get of the record is deeply equal to the seed: `name` deleted names `field "name"`; `name` as the empty string names `field "name"`; `name` as a number names `field "name"`; `category_id` as the empty string names `field "category_id"`; `user_id` deleted names `field "user_id"`; `created_at` as a number names `field "created_at"`. The message also contains `conversation_categories`.
- `rename_category` renames in place: with one category stored as `"Physics"`, `rename_category(category_id, "  Natural   Philosophy ")` resolves, and a raw get shows `name` equal to `"Natural Philosophy"` with `category_id`, `user_id`, and `created_at` unchanged.
- `rename_category` on an id with no record rejects with a `Category_absent_error`, the error is not an instance of `Storage_failure`, the message contains that id, the handler was not called, and a raw get-all of the store is deeply equal to what it was.
- `rename_category` to the same normalised name writes nothing: with `"Deep Space"` stored, read the raw record, call `rename_category(category_id, " Deep  Space ")`, and assert the raw record is deeply equal to what it was. The mutate answered `unchanged`.
- `create_category("u1", "   ")` rejects with a `Storage_failure` whose message contains `field "name"`, the handler was called exactly once, and a raw get-all of the store is empty. The store refuses a blank name instead of writing a category no caller could ever find again.
- `create_category("", "Physics")` rejects with a `Storage_failure` whose message contains `field "user_id"`, the handler was called exactly once, and a raw get-all of the store is empty.

#### `tests/storage/custom_style_store.test.ts` — extended

The existing pure cases for `mint_style_id` and `build_custom_style_record` stay, including the `new Blob(["x"], { type: "image/avif" })` they build. The file gains the harness and imports `read_custom_styles_for_user`, `put_custom_style`, `delete_custom_style_record`, and `validate_stored_custom_style`.

Seeding shape: `{ style_id, user_id, world_id, display_name, created_at, image_blob, settings }`, the Blob built as the existing cases build it.

- `read_custom_styles_for_user("u1")` equals the empty list when nothing is stored, and the handler was not called.
- No case reads a well-formed record back. Decided after the first run: `fake-indexeddb` hands a stored `Blob` back as an empty object, so `expect_blob` refuses every successful read under the harness, and the round trip, the one-user's-styles-only case, the legitimate empty `display_name` case, and the two `settings` corruption cases (which never reach `settings`, since `image_blob` is validated first) are not written. The round trip is checked in the browser instead (`Tasks/the_human_tests/storage_seam/step_5/custom_style_round_trip/`). The file states the reason once in a comment above the validation cases.
- `read_custom_styles_for_user("")` rejects with a `Storage_failure` and the handler was called exactly once. This is the second cross-user path closed.
- Corruption, one case each, seeded as the only record for `"u1"`, each asserting a `Storage_failure` from `read_custom_styles_for_user("u1")` naming the field path, the handler called exactly once, and the raw record deeply equal to a raw read taken right after the seed: `image_blob` as the string `"blob"` names `field "image_blob"`; `image_blob` deleted names `field "image_blob"`; `style_id` as the empty string names `field "style_id"`; `world_id` deleted names `field "world_id"`; `created_at` as the empty string names `field "created_at"`; `display_name` as a number names `field "display_name"`.
- The write validates too: `put_custom_style` given a record whose `image_blob` is a string rejects with a `Storage_failure` naming `field "image_blob"`, the handler was called exactly once, and a raw get-all of the store is empty.
- `delete_custom_style_record` removes exactly one record: with two seeded, deleting the first leaves the second and only the second.
- `delete_custom_style_record` on a `style_id` with no record resolves without error, the handler was not called, and a raw get-all is unchanged.
- `delete_custom_style_record("")` rejects with a `Storage_failure`, the handler was called exactly once, and a raw get-all is unchanged.

#### `tests/storage/notebook_store.test.ts` — new

Imports `read_notebook`, `write_notebook_page`, `delete_notebook_page`, and `validate_stored_notebook` from `@src/storage/notebook_store`, plus the harness.

Seeding shape: `{ user_id, pages }`.

- `read_notebook("u1")` is `null` when nothing is stored, and the handler was not called.
- The first write creates the record: `write_notebook_page("u1", "The sea", "text")` then `read_notebook("u1")` is deeply equal to `{ user_id: "u1", pages: { "The sea": "text" } }`, and `Object.keys` of the raw record, sorted, equals `["pages", "user_id"]`.
- L2, the case the finding names: seed a notebook holding one page `"Sea"`; call `write_notebook_page("u1", "A", "a")` and `write_notebook_page("u1", "B", "b")` without awaiting the first, then await both; assert that the stored `pages` holds all three titles and that each value equals what was written. Both writes survive because each one's get and put share a transaction. If `fake-indexeddb` does not serialise the two readwrite transactions and the case proves flaky, it is reported as a finding rather than worked around; see Risks.
- A write over an existing page replaces its content and leaves the others: seed two pages, write the first with new content, and assert `pages` is deeply equal to the expected two-page object.
- A write of identical content writes nothing: seed one page, read the raw record, call `write_notebook_page` with that same content, and assert the raw record is deeply equal to what it was. The mutate answered `unchanged`.
- `delete_notebook_page` removes one page and leaves the others: with two pages seeded, `Object.keys` of the stored `pages` afterwards equals the other title alone.
- `delete_notebook_page` for a title that is not in the notebook resolves without error, the handler was not called, and the raw record is deeply equal to what it was. This is the decided behaviour.
- `delete_notebook_page` for a user with no notebook record leaves a record holding no pages: afterwards the raw record is deeply equal to `{ user_id: "u1", pages: {} }`. This pins the seam's create path, and it is what the store does today.
- The page order survives a mutate: seed `pages` with the titles `"One"`, `"Two"`, `"Three"` in that order, write a fourth page `"Four"`, and assert `Object.keys` of the stored `pages` equals `["One", "Two", "Three", "Four"]`.
- Corruption, one case each, asserting a `Storage_failure` from `read_notebook("u1")` naming the field path, the handler called exactly once, and the raw record deeply equal to the seed: `pages` as an array names `field "pages"`; `pages` deleted names `field "pages"`; `pages` holding a number under the title `"Sea"` names `field "pages.Sea"`; `pages` holding `null` under a title names that title's path; `user_id` deleted names `field "user_id"`; `user_id` as the empty string names `field "user_id"`.
- The write refuses a damaged record: seed a notebook whose `pages` is an array, call `write_notebook_page("u1", "A", "a")`, and assert it rejects with a `Storage_failure` naming `field "pages"`, the handler was called exactly once, and the raw record is deeply equal to the seed — nothing was written over the damaged notebook.
- `read_notebook("")` rejects with a `Storage_failure` and the handler was called exactly once.

#### `tests/storage/meeting_store.test.ts` — extended

The existing pure case for `build_meeting_turn_record` stays, including its assertions that `messages` and `message_id` are `undefined` on a fresh turn. The file gains the harness and imports `read_meeting`, `append_meeting_turn`, `store_meeting_reply`, `validate_stored_meeting`, `validate_stored_meeting_turn`, and `Meeting_turn_absent_error`.

Seeding shapes: a meeting is `{ user_id, meeting_kind: "meet_otis", wrapped: false, created_at, turns: [] }`; a turn is `{ turn_id, user_message, wraps, created_at }` plus whichever optional field the case needs.

- `read_meeting("u1", "meet_otis")` is `null` when nothing is stored, and the handler was not called.
- The first append creates the meeting: `append_meeting_turn("u1", "meet_otis", turn)` then `read_meeting("u1", "meet_otis")` holds `user_id` `"u1"`, `meeting_kind` `"meet_otis"`, `wrapped` false, a non-empty `created_at`, and one turn equal to the appended one; `Object.keys` of the raw record, sorted, equals `["created_at", "meeting_kind", "turns", "user_id", "wrapped"]`.
- A second append leaves two turns in order.
- `store_meeting_reply` sets the reply without wrapping: with one turn stored, call it with `{ messages: [{ role: "user", content: "x" }], message_id: "m1" }` and no wrap argument, then assert the stored turn's `messages` is deeply equal, its `message_id` equals `"m1"`, and the meeting's `wrapped` is still false.
- `store_meeting_reply` with the wrap argument true sets `wrapped` to true in the same write, and the stored turn carries its reply.
- `store_meeting_reply` with a `turn_id` that is not in the meeting rejects with a `Meeting_turn_absent_error`, the error is not an instance of `Storage_failure`, the message contains both that turn id and the user id, the handler was not called, and a raw get shows the meeting deeply equal to what it was.
- `store_meeting_reply` for a user with no meeting record rejects with the same class, the handler was not called, and a raw get-all of `meetings` is empty — the created record is not written either.
- The optional fields stay absent through a mutate: seed a meeting with one turn carrying neither `messages` nor `message_id`, run `append_meeting_turn` with a second turn, then raw-get and assert that `Object.keys` of the first stored turn, sorted, equals `["created_at", "turn_id", "user_message", "wraps"]`. This is the assertion that the persisted shape did not change.
- The legitimate values pass: a turn with `message_id: null` reads back with `message_id` equal to `null`; a turn with `messages: []` reads back with an empty array; a turn with `user_message` equal to `""` reads back.
- Corruption, one case each, asserting a `Storage_failure` from `read_meeting("u1", "meet_otis")` naming the field path, the handler called exactly once, and the raw record deeply equal to the seed: `meeting_kind` as `"meet_someone"` names `field "meeting_kind"`; `wrapped` as the string `"false"` names `field "wrapped"`; `turns` as an object names `field "turns"`; `created_at` deleted names `field "created_at"`; the first turn without `turn_id` names `field "turns[0].turn_id"`; the first turn without `wraps` names `field "turns[0].wraps"`; the first turn's `messages` as an object names `field "turns[0].messages"`; the first turn's `message_id` as a number names `field "turns[0].message_id"`; the second turn's `user_message` as a number names `field "turns[1].user_message"`.
- The write refuses a damaged meeting: with `wrapped` seeded as the string `"false"`, `append_meeting_turn` rejects with a `Storage_failure` naming `field "wrapped"`, the handler was called exactly once, and the raw record is deeply equal to the seed.
- `read_meeting("", "meet_otis")` rejects with a `Storage_failure` and the handler was called exactly once — the first component of the compound key is unusable.

#### `tests/storage/tool_result_store.test.ts` — extended

The existing pure cases for `to_stored_tool_results`, with `result` values of both arms, stay. The file gains the harness and imports `write_tool_results_for_turn`, `read_tool_results_for_turns`, `validate_stored_tool_result`, and `validate_stored_tool_result_outcome`.

Seeding shape: `{ turn_id, tool_use_id, tool_name, result }`, put without an explicit key, because the store's key path is `["turn_id", "tool_use_id"]`.

- `read_tool_results_for_turns([])` resolves to a map whose `size` is zero, and the handler was not called.
- `read_tool_results_for_turns(["t1"])` with nothing stored resolves to a map where `has("t1")` is false — a turn with no rows is absent from the map, not present with an empty list.
- Round trip: `write_tool_results_for_turn("t1", [two entries])` then `read_tool_results_for_turns(["t1"])` gives two records under `"t1"`, each with `turn_id` `"t1"` and with `tool_use_id`, `tool_name`, and `result` deeply equal to what was written.
- `write_tool_results_for_turn("t1", [])` writes nothing: a raw get-all of `tool_results` is empty.
- One read over three ids returns only the turns that have rows, and no row appears under another turn's id: seed two rows for `"t1"` and one for `"t2"`, read `["t1", "t2", "t3"]`, and assert the map has `"t1"` with two rows, `"t2"` with one, and no `"t3"`.
- The write is one transaction: call `write_tool_results_for_turn("t1", [...])` with two entries of which the second carries `result` as `{ outcome: "maybe" }`, assert it rejects with a `Storage_failure` whose message contains `field "result.outcome"`, that the handler was called exactly once, and that a raw get-all of `tool_results` is empty — the first put was rolled back with the transaction.
- Corruption on the read, one case each, seeded for `"t1"` and asserting a `Storage_failure` from `read_tool_results_for_turns(["t1"])` naming the field path, the handler called exactly once, and the raw row deeply equal to the seed: `result` deleted names `field "result"`; `result` as a string names `field "result"`; `result.outcome` as `"maybe"` names `field "result.outcome"`; `result` as `{ outcome: "ok" }` names `field "result.record"`; `result` as `{ outcome: "ok", record: [] }` names `field "result.record"`; `result` as `{ outcome: "error", status: 7 }` names `field "result.status"`; `result` as `{ outcome: "error", detail: [] }` names `field "result.detail"`; `tool_name` as the empty string names `field "tool_name"`; `tool_name` deleted names `field "tool_name"`; `tool_use_id` as the empty string names `field "tool_use_id"`. `turn_id` has no corruption case: it is both a key component and the index key the read queries, so a row whose `turn_id` is damaged cannot be found by the read in the first place.
- The legitimate arms pass, asserted on the stored keys after a round trip: `{ outcome: "ok", record: {} }` reads back with `Object.keys(result)`, sorted, equal to `["outcome", "record"]`; `{ outcome: "error" }` reads back with `Object.keys(result)` equal to `["outcome"]`, holding neither `status` nor `detail`; `{ outcome: "error", status: "x", detail: "y" }` reads back with all three.
- `read_tool_results_for_turns([""])` rejects with a `Storage_failure` and the handler was called exactly once.

#### `tests/storage/user_database_deletion.test.ts` — new

Imports `delete_user_database_records` from `@src/storage/user_database_deletion`, plus the harness and every store and index name it seeds. It uses no module mock: the real conversation store is loaded, because the deletion imports `validate_stored_conversation` and `delete_tool_results_of_turns` from it.

One private helper seeds all seven object stores for two users and returns what it seeded, so a case can compare the whole database against it afterwards:

- `conversations`: two records for `"u1"`, each with two turns, and one for `"u2"` with one turn, each record complete as `validate_stored_conversation` requires — `conversation_id`, `user_id`, `intent_id`, `created_at`, `conversation_opening` as an object, and `turns` of complete turns.
- `conversation_categories`: two records for `"u1"`, one for `"u2"`.
- `tool_results`: two rows for each of `"u1"`'s four turns and one row for `"u2"`'s turn.
- `notebooks`: one record per user.
- `person_information`: one record per user.
- `meetings`: one record per user, keyed `[user_id, "meet_otis"]`.
- `custom_styles`: two records for `"u1"`, one for `"u2"`.

Only the conversations are validated by the deletion path, which reads the categories and the custom styles as primary keys and deletes the notebook, the person information, and the meetings by key or prefix. The other six stores' seeds therefore need only the fields their key path and index read — which is what keeps this file independent of whether the harness can round-trip a `Blob`.

- The deletion removes exactly the first user's rows: after `delete_user_database_records("u1")`, a raw get-all of each of the seven stores holds exactly the second user's records — one conversation with `user_id` `"u2"`, one category, one tool-result row whose `turn_id` is `"u2"`'s turn's, one notebook, one person-information record, one meeting keyed `["u2", "meet_otis"]`, and one custom style — and no record anywhere carries `user_id` `"u1"`. The handler was not called.
- An unusable id halts with nothing written: with the same seed, `delete_user_database_records("")` rejects with an instance of `Storage_failure`, the handler was called exactly once, and a raw get-all of all seven stores is deeply equal to the seed. This is the Users page gap closed.
- A damaged conversation halts the deletion with nothing written: seed as above but with the first turn of `"u1"`'s second conversation missing its `turn_id`; `delete_user_database_records("u1")` rejects with a `Storage_failure` whose message contains `field "turns[0].turn_id"`, the handler was called exactly once, and a raw get-all of all seven stores is deeply equal to the seed — including `"u1"`'s first conversation, which would otherwise have been deleted.
- A user with nothing stored: `delete_user_database_records("u3")` resolves without error, the handler was not called, and all seven stores are deeply equal to the seed.
- The meetings prefix delete does not reach a longer id: seed meetings for `"u1"` and for `"u1x"`, run `delete_user_database_records("u1")`, and assert that the meeting keyed `["u1x", "meet_otis"]` is still there and the one keyed `["u1", "meet_otis"]` is gone.
- A user whose conversations have no tool-result rows: with one conversation for `"u1"` and no `tool_results` rows at all, the deletion resolves, the conversation is gone, and the handler was not called.

#### `tests/storage/seam_boundary.test.ts` — three edits, no others

- Delete the seven allowlist entries `"src/storage/conversation_category_store.ts"`, `"src/storage/custom_style_store.ts"`, `"src/storage/notebook_store.ts"`, `"src/storage/meeting_store.ts"`, `"src/storage/tool_result_store.ts"`, `"src/storage/user_database_deletion.ts"`, and `"src/storage/technical_config_storage.ts"`.
- Delete the comment line `// Removed by Step 5.` that grouped them, since the group is now empty.
- Update the header comment above the array, which states the number of entries in words, from "Seventeen files" to "Ten files". If the number of entries left after the seven deletions is not ten, the test agent reports the discrepancy to the session model instead of guessing a word.

`src/storage/indexed_db.ts` stays on the list under its own comment, as the schema module, and `src/storage/usage_records_store.ts` stays under Step 6's group. None of the seven entries may be left in place: the test's third assertion fails when an allowlist entry no longer matches any forbidden pattern, and after this step none of the seven matches one. That is the ratchet, and it is what makes the allowlist shrink-only.

#### Behaviours to keep green without changing their files

- `tests/storage/technical_config_storage.test.ts` drives every export of the technical config module through cleared localStorage: the API key round trip and clear, the cache defaults and round trips, the model and effort defaults and round trips, the fallback when the raw entries hold values outside the selectable lists, and the reveal flag. Every export keeps its name, its signature, and its behaviour, the seam's string operations return and store exactly the strings the raw calls did, and no entry in the module is validated, so no stored value can raise. The file needs no edit and is run as a confirmation.
- `tests/pages/conversation_page.test.ts` partially mocks `@src/storage/tool_result_store` with a factory that spreads the actual module and replaces `read_tool_results_for_turns` by name, and also partially mocks the conversation store. The replaced function keeps its name and its signature, so the file needs no edit; its module graph changed, because the real tool result store now imports the seam, so it is run.
- `tests/storage/user_deletion.test.ts` and `tests/pages/users_page.test.ts` mock `@src/storage/user_database_deletion` wholesale, replacing `delete_user_database_records` by a resolved `vi.fn()`. The export keeps its name and signature, so both need no edit and both are run.
- `tests/initial_route.test.ts` drives `determine_initial_route` through `write_stored_api_key` and the two session-state writers with no mock. `read_stored_api_key` is the one read in `determine_initial_route` this step moves, and it keeps its name, signature, and return type, so the file needs no edit and is run.
- `tests/backup/persistence_sweep.test.ts` imports the key constant from the technical config module and exercises a module that imports `await_request` and `open_thinking_machines_database` from `src/storage/indexed_db.ts`, which this step edits. Neither of those two exports changes, and the constant stays exported, so the file needs no edit and is run.
- `tests/anthropic/side_call.test.ts`, `tests/otis/run_otis_turn.test.ts`, `tests/model_selection_hotkey.test.ts`, and `tests/pages/technical_config_page.test.ts` import writers or readers from the technical config module for their setup and assert nothing about its internals; `tests/pages/prompt_box.test.ts` partially mocks that module and replaces `read_stored_api_key`. Every export they touch keeps its name and signature, so none needs an edit, and the module's own file above covers the changed code.
- The five conversation-history test files that import `Stored_conversation_category` as a type only, and `tests/otis/ruse_generator_tool.test.ts` which imports `Stored_tool_result` as a type only, need no change: both interfaces keep their shapes.
- `tests/storage/seam/database_seam.test.ts`, `tests/storage/person_information_store.test.ts`, and `tests/storage/conversation_store.test.ts` import `open_thinking_machines_database` and store and index names from `@src/storage/indexed_db` and nothing else from it, and no test imports `run_write_transaction`, `run_multi_store_write_transaction`, or `await_request`. Deleting the multi-store helper therefore breaks no test file.

### Verification

Run these as separate invocations, never chained and never in parallel.

- `npx tsc`
- `npx vitest run tests/storage/conversation_category_store.test.ts`
- `npx vitest run tests/storage/custom_style_store.test.ts`
- `npx vitest run tests/storage/notebook_store.test.ts`
- `npx vitest run tests/storage/meeting_store.test.ts`
- `npx vitest run tests/storage/tool_result_store.test.ts`
- `npx vitest run tests/storage/user_database_deletion.test.ts`
- `npx vitest run tests/storage/seam_boundary.test.ts`
- `npx vitest run tests/storage/technical_config_storage.test.ts`
- `npx vitest run tests/pages/conversation_page.test.ts`
- `npx vitest run tests/storage/user_deletion.test.ts`
- `npx vitest run tests/pages/users_page.test.ts`
- `npx vitest run tests/initial_route.test.ts`
- `npx vitest run tests/backup/persistence_sweep.test.ts`

Never `npm test`. The gate is `tsc` clean plus the seven edited or new test files green and the six confirmation files green.

If `tsc` reports `Fatal process out of memory`, or many tests crash at once with no assertion behind them: stop and report. Do not retry.

### The catch sites

Confirmed against the code. In every case where a `Storage_failure` is involved, `report_storage_failure` in `src/storage/seam/storage_failure.ts` calls the halt handler before it throws, so by the time any of these catches runs the notice has already replaced the application root and the status text lands in a replaced root. The two logical-absence errors this step adds never go through that path and never halt. None of the five sites is changed, and no catch is added anywhere.

All five can see a `Storage_failure` from at least one of this step's stores:

- The `try` around `execute_pending_turn` in `handle_send` in `src/pages/prompt_box.ts`. `execute_pending_turn_unguarded` in `src/otis/conversation_turn.ts` awaits `write_tool_results_for_turn` before it stores the outcome, and `build_user_context_for_current_user` in `src/otis/otis_user_context.ts` awaits `read_notebook`, so this catch sees the tool result store and the notebook store. Its `on_reply_ready` and `on_reply_resolved` callbacks are awaited inside the same `try`, so the tool-result reads they reach through `prepare_reveal_from_storage` and `reload_to_latest` in `src/pages/conversation_page.ts` are covered by it as well. It calls `on_reply_failed` with the message.
- The catch in `resume_unfinished_turn`, nested inside `initialize_conversation_page` in `src/pages/conversation_page.ts`, around its `execute_pending_turn` call. It reaches the same two stores by the same two paths and renders the waiting area as `failed` with the detail. A `Category_absent_error` from `rename_category` reaches it too, through `drive_tool_loop`; see the trace below.
- The initial-load catch in `initialize_meet_otis_step` in `src/pages/onboarding/meet_otis_step.ts`. Its `try` wraps `read_person_information`, the conditional `write_person_information`, and `read_meeting`, so it sees the meeting store. It writes the caught value into the initial status text.
- The `submit_new_turn` catch in the same file. Its `try` wraps `append_meeting_turn` only, so it sees the meeting store; it pops the turn it had pushed in memory, writes the status line, and clears the in-flight state. No logical-absence error can reach it, because `append_meeting_turn` passes `create` and its change always finds what it needs.
- The `run_pending_turn` catch in the same file. Its `try` wraps `read_stored_api_key`, `build_user_context_for_current_user`, `read_selected_otis_model`, `read_selected_reasoning_effort`, `run_otis_turn`, and `store_meeting_reply`, so it sees the meeting store and the notebook store, and it is where the new `Meeting_turn_absent_error` is rendered: the status line reads the interrupted-thinking string followed by the error's own sentence. The technical config reads inside it cannot raise, because string entries are not validated.

Paths that reach this step's stores with no catch at all are named so the reviewer does not look for one. None is changed.

- `render_home` in `src/pages/home_page.ts` reads the categories beside the conversations in one `Promise.all`, inside an `async` function that `render_home_page` starts with `void`. A `Storage_failure` there is an unhandled rejection that `install_uncaught_error_logging` logs, after the halt has replaced the root.
- The tool-result reads in `src/pages/conversation_page.ts` outside `resume_unfinished_turn`: the one in `initialize_conversation_page` that fills `tool_results_by_turn` before the page is mounted, the one `prepare_reveal_from_storage` issues from `resume_unfinished_turn`'s ready branch, which sits above that function's `try`, and the one `reload_to_latest` issues from `handle_reveal`, whose `try` has a `finally` and no `catch` and whose click listener discards the promise with `void`.
- The custom styles load: `void load_custom_styles_for_current_user()` in `src/main.ts` at boot, and the same discarded call in the entry-button and delete handlers of `build_user_row` in `src/pages/users_page.ts`. `save_new_custom_style`, `update_custom_style`, and `delete_custom_style` in `src/thinking_visuals/custom_styles.ts` are awaited by the custom style controller from the dialog's outcome, with no catch on the way.
- The notebook reads: `read_notebook` in `build_user_context_for_current_user`, covered by three of the five catches above and by nothing on the other paths that call it, and `read_listener_taste` in `src/thinking_visuals/thinking_visual_content.ts`, which `build_soundscape_context` awaits and which reaches the UI through `request_soundscape`, called as a discarded promise by `create_soundscape` in `src/thinking_visuals/visuals/soundscape.ts`. The notebook tool dispatch in `create_notebook_dispatch` is covered by the trace below.
- `determine_initial_route` in `src/initial_route.ts` reads the API key with no catch of its own; it runs inside the boot `try` in `src/main.ts`, whose `catch` logs and skips the second render. That read cannot raise after this step either, because a string entry is never validated and the key is a non-empty constant.
- `handle_sort` in `src/pages/conversation_page.ts` awaits `run_sort_conversation_flow` inside a `try`/`finally` with no `catch`, from a click listener that discards the promise with `void`. That flow reads the categories and may call `create_category`, so a `Storage_failure` from either is an unhandled rejection after the halt.
- `drive_tool_loop` in `src/anthropic/anthropic_client_seam.ts` awaits `dispatch(block)` with no `try` around it. Two of this step's stores are reached through it: `apply_conversation_history_write_effect` in `src/conversation_history/conversation_history_write_tools.ts` calls `create_category` and `rename_category`, and `create_notebook_dispatch` in `src/otis/notebook_tools.ts` calls `read_notebook`, `write_notebook_page`, and `delete_notebook_page`. A rejection there rejects `run_otis_turn` and lands in `handle_send`'s existing catch or in `resume_unfinished_turn`'s catch, where it renders as a failed turn with the error's message. That is where a `Category_absent_error` is rendered: `evaluate_rename_category` validated the category against the snapshot before the call, so the error means the category was deleted between the snapshot read and the write, and the person sees the failed turn naming the category and the operation. The same path renders a `Storage_failure` from any of the four notebook and category writes, after the halt.
- The delete handler in `build_user_row` in `src/pages/users_page.ts` awaits `delete_user` in an `async` click listener with no catch. `delete_user` in `src/storage/user_deletion.ts` awaits `delete_user_database_records` first, so an unusable id or a damaged conversation now raises a `Storage_failure` that halts through the handler and then becomes an unhandled rejection after the root has been replaced, with nothing written and nothing deleted. That is the Users page gap as the master plan words it, and it is not widened.
- The dev console helpers `src/dev/conversation_history_console_helper.ts`, `src/dev/notebook_dump_console_helper.ts`, and `src/dev/meeting_dump_console_helper.ts` are invoked by hand; a failure there rejects at the console. The first calls `read_categories_for_user` after an explicit current-user check; the other two read their stores raw and are permanently allowlisted.

### Risks and open points

- The handle expressed every operation this step needs, so Step 1 is not revisited. `read_tool_results_for_turns` and the user deletion need `get_records_by_index_key`, `get_primary_keys_by_index_key`, `put_record`, `delete_record`, and `delete_records_with_key_prefix`; everything else is a single-request operation or `mutate_record`. The prefix delete's precondition — every key component after the prefix is a string — holds for `meetings`, whose only later component is `meeting_kind`.
- The seam offers no multi-step readonly transaction. `run_storage_transaction` runs `readwrite`, so `read_tool_results_for_turns`, which reads and writes nothing, now takes a readwrite transaction on `tool_results`. Nothing in the application is blocked measurably by it — the only other writer of that store is `write_tool_results_for_turn`, once per turn — but it is a lock taken for a read, and the honest alternative is one `read_records_by_index_key` per turn, which opens the database once per complete turn of the conversation on every page load. The reviewer should confirm the trade; a readonly variant of `run_storage_transaction` would be a Step 1 revision and is deliberately not planned here.
- The L2 test depends on `fake-indexeddb` serialising two readwrite transactions over the same store from two connections. A browser does; if the harness does not, the case that asserts two concurrent page writes both survive will be flaky or will fail against correct code. The test agent reports that as a finding rather than changing the source, and the fix in that case is a browser check at the close, not a source change.
- The custom style round-trip case depends on `fake-indexeddb`'s structured clone preserving a `Blob`. If it does not, `image_blob` comes back as something `expect_blob` rejects and the read case fails against correct code. Only the read is affected: `put_custom_style` validates the in-memory record, whose `image_blob` is a real `Blob` whatever the harness does with it afterwards, and the deletion test never validates a custom style. The test agent reports a harness limitation as a finding; the browser check at the close is what settles the round trip.
- A blank category name now raises a `Storage_failure` instead of being written. `create_category("u1", "   ")` and `rename_category(id, "   ")` both produce a normalised empty name, which `validate_stored_conversation_category` refuses on the write path, and a refusal on a write path is a halt. No caller can produce it: `resolve_category_target` in `src/conversation_history/conversation_history_write_tools.ts` returns `null` for a blank name, `evaluate_rename_category` refuses a blank `new_name`, and the sort dialog requires a category. The reviewer should weigh the alternative, `expect_string` for `name`, which would store a category no code path can ever match, rename, or merge.
- `read_custom_styles_for_user` and `read_categories_for_user` now raise on an empty id where they used to return every user's records. Both are reached only with a user id taken from a validated user record or from `resolve_custom_style_user_id`, which substitutes a non-empty gallery id when no user is current. The one way in is a hand-edited `thinking_machines.current_user_id` holding the empty string, which `read_string_entry` returns as `""` and which `?? gallery_user_id` does not catch, since it is not `null`. That path now fails closed, which is the point.
- A damaged conversation blocks the deletion of its user. `delete_user_database_records` computes its deletes from the validated conversations, so a record that fails `validate_stored_conversation` halts the deletion with nothing written, and the person cannot remove that user from the Users page until the record is repaired or removed by hand. That is the halt rule applied consistently, and it is the same shape as the whole-read-fails rule elsewhere, but it is a new way for a damaged record to block a repair action. The reviewer should confirm it is wanted; the alternative would be a deletion that reads primary keys only and never validates, which would lose the tool-result deletes, since those are computed from each conversation's turns.
- `store_meeting_reply` raising leaves the reply on screen and not in storage. `run_pending_turn` assigns `pending_turn.messages` and `pending_turn.message_id` in memory before it calls the store, and its `finally` renders the latest reply from that in-memory list, so the person reads a reply that a reload will not bring back — with the status line now saying that the turn was interrupted and naming the write. Today the same reply is shown and silently not stored. The behaviour is strictly better and still imperfect; making the page drop the in-memory reply on a failed store would be a change to a catch site, which the master plan forbids here.
- `delete_notebook_page` for a user with no notebook record creates an empty notebook record, because the seam's `create` path writes whatever `create` built regardless of the change's answer. That is exactly what the current `update_notebook` does, and it is unreachable from the tools, but it is the same asymmetry Step 4 recorded for the session state: the seam cannot express "create only if the change put something in it" in one call. The workaround Step 4 used — write the first value through a separate call on the `absent` outcome — is not applied here, because the notebook's writer genuinely wants the create and the only unreachable case is harmless.
- `run_write_transaction` and `await_request` stay in `src/storage/indexed_db.ts` against the letter of the master plan's Step 5 line. The reason is in decision 3: four modules outside `src/storage/` still import them, and all four are out of scope. The consequence is that the schema module keeps two helpers no store uses, which a reader could mistake for leftovers; the alternative, moving them into `src/diagnostics/` and `src/dev/` and `src/backup/`, changes three folders this step must not touch. Step 7 can note it, or a later step can move them when `src/backup/` is open anyway.
- One drift `tsc` cannot see, the same asymmetry Step 3 recorded: a kind added to `Meeting_kind` or an arm added to `Stored_tool_result_outcome` and handled in the validator but not added to `meeting_kinds` or `stored_tool_result_outcomes` would be rejected at read time by `expect_one_of`. The reverse drift fails `tsc` inside the validator. It is named here rather than guarded with a type-level coverage check.
- Every database assertion runs against `fake-indexeddb`, not a browser. The operations this step relies on are keyed gets and puts, index `getAll`, index `getAllKeys`, keyed deletes, and one bound-range delete, all inside one transaction. Two things are worth one browser check at the close: that the bound range in `delete_records_with_key_prefix` removes exactly one user's meetings, and that two concurrent notebook writes both land.
- The whole deletion now runs inside one transaction whose scope is seven stores, as it did before, but the conversations are read validated rather than cast. A user with many conversations therefore validates every conversation record, with its turns, before anything is deleted. The cost is linear in the stored data and runs once per user deletion; it is named because it is a new cost on a path that used to read the records blindly.
- After this step `src/storage/usage_records_store.ts` is the only store left off the seam, so `src/anthropic/record_model_usage.ts` still reads and writes a ledger that no validator protects while every other store is covered. That is Step 6's, and the staged asymmetry is the same one Steps 3 and 4 left behind them.
