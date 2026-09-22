# Storage seam, Step 2 — person information

Step 2 moves `src/storage/person_information_store.ts` onto the seam built in Step 1: the module gains the constructing validator for `Stored_person_information` beside the interface, `read_person_information` runs through the seam's single-request read, `write_person_information` runs through the seam's put, and the module loses every raw storage import except the store-name constant. The export signatures do not change, so no consumer changes. The step closes M1: `read_person_information` returns `null` for an absent record only, and a record whose `content` is missing or is not a string raises a `Storage_failure` naming the field instead of reading as absent. The boundary test's allowlist loses this module.

Register: plain, precise engineering English. No line numbers anywhere in this plan; refer to files, functions, sections, and concepts by name.

## Decisions already made

### From `Tasks/storage_seam.md` — binding, not open to this plan or its reviewer

The step section, copied from the master plan:

> ### Step 2 — Person information
> The smallest store, to prove the mechanics.
> - `src/storage/person_information_store.ts`: the validator for `Stored_person_information`; `read_person_information` through the single-request read, returning `content` or `null`, where `null` now means absent only; `write_person_information` through put. The store's export signatures stay.
> - `initialize_meet_otis_step` in `src/pages/onboarding/meet_otis_step.ts` is unchanged: its `null` check is now correct by construction.
> - The allowlist loses this module.
> Closes M1. Gate: `tsc` clean; the touched test files green.

The decisions from the master plan that this step rests on:

- The halt rule. A read that fails raises and names what could not be read. Nothing is written or deleted on that path. No migration, no repair, no fallback value.
- Absent is a value, unreadable is an error. A missing record reads as `null`. A record that fails its validator, or a key that cannot be used, raises. No three-state result type.
- The halt is application-wide, mid-session as at boot. The seam reports to the handler registered at boot and then throws. A caller that catches the error cannot undo the halt.
- Validators are hand-written, shallow, and constructing. Each `Stored_*` type gets one validator beside its interface, in its store module, built field by field from the blocks in `src/storage/seam/record_validation.ts`, so a field added to the interface fails `tsc` inside the validator.
- Validation runs on every read and on every write, inside the seam, with the same function.
- Keys are validated and never passed bare.
- On a write the seam validates the record and stores the caller's record; on a read it returns the validator's constructed value.
- Never catch a `Storage_failure` to continue. The only catch sites that may see one are the five listed under "The halt" in the master plan, and they are not changed.
- The storage shape is frozen. No store, index, key path, key, or persisted field changes. The database version stays at one.
- The boundary is strict and checked by `tests/storage/seam_boundary.test.ts`, whose allowlist shrinks by every step and never grows.
- The test harness is `fake-indexeddb`, imported as `fake-indexeddb/auto` at the top of each test file that needs a database and never through a global setup.
- Step 7 owns every change under `documentation/`. `Status.md` and `documentation/roadmap_and_milestones.md` are the session model's, never an agent's.

### Chosen by this plan — open to the reviewer

Each of these is mine, not the master plan's.

1. The validator is named `validate_stored_person_information`, and the convention it sets for the later steps is `validate_` plus the validated interface name lower-cased. Reason: Step 6 imports every store's validator into `src/backup/restore_backup.ts` for the restore check, so the names have to be unambiguous in one import list and mechanically derivable from the type they validate. The Step 1 database-seam test used the local name `validate_person_information` for a test-local validator of the same shape; that is a test fixture, not this export, and the two do not meet.
2. `content` is checked with `expect_string`, not `expect_non_empty_string`. Reason: `initialize_meet_otis_step` in `src/pages/onboarding/meet_otis_step.ts` seeds the empty string as the record's content when the read returns `null`, so the empty string is a legitimate stored value and the record is empty for the whole of the meet-Otis conversation until Otis writes through `person_information_write`.
3. `user_id` is checked with `expect_non_empty_string`. Reason: it is the store's key path (`src/storage/indexed_db.ts`), and a record whose key field is empty cannot be addressed by `read_person_information`.
4. `read_person_information` keeps its return type `Promise<string | null>` and unwraps the record in the store, not at its callers. Reason: the master plan fixes the export signatures, and `build_user_context_for_current_user` in `src/otis/otis_user_context.ts`, `read_listener_taste` in `src/thinking_visuals/thinking_visual_content.ts`, and `initialize_meet_otis_step` all consume the content string.
5. `write_person_information` goes through `put_record`, not through `mutate_record`. Reason: the operation replaces the whole record and needs no prior value, so a read-modify-write would add a get that changes nothing and would have to decide what an absent record means.
6. `Stored_person_information` and the validator are both exported from the store module. Reason: `src/dev/notebook_dump_console_helper.ts` already imports the type, and Step 6 imports the validator.
7. The store imports `person_information_store_name` from `./indexed_db` and nothing else from that module. Reason: the boundary test forbids `open_thinking_machines_database`, the `IDB*` type names, `indexedDB`, `localStorage`, `sessionStorage`, and `as Stored_` casts; a store-name constant is none of these, and the schema stays single-sourced.
8. The new test file is `tests/storage/person_information_store.test.ts`, mirroring the source path as `tests/storage/` already does.
9. The behaviour change on an empty `user_id` is deliberate and is asserted: the read used to return `null` for it and now raises a `Storage_failure`, and the write used to store a record under an empty key and now raises before anything is queued. Reason: the seam's key rule and the validator both fail closed, and no caller passes an empty id today — `initialize_meet_otis_step` reads `current_user.user_id` only after its `if (!current_user)` return, `build_user_context_for_current_user` after the same check, and `read_listener_taste` after `if (!user_id) return ""`.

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

New files:

- `tests/storage/person_information_store.test.ts` — the store's first test file.

Changed files:

- `src/storage/person_information_store.ts` — the validator, the read through the seam, the write through the seam, the import list.
- `tests/storage/seam_boundary.test.ts` — one allowlist entry and its comment line removed, the header count updated.

Deliberately not changed:

- The storage shape: no store, no index, no key path, no key, no persisted field. The `person_information` store stays keyed by `user_id` and holds `user_id` plus `content`. The database version constant in `src/storage/indexed_db.ts` stays at one.
- `src/storage/indexed_db.ts` — untouched. It keeps the schema, `open_thinking_machines_database`, `run_write_transaction`, `run_multi_store_write_transaction`, and `await_request`; the last three go in Step 5, once no store imports them.
- `src/storage/seam/` — all four modules untouched. This step uses `read_record` and `put_record` from `database_seam.ts` and the blocks from `record_validation.ts` as they stand, and needs nothing else from the seam.
- Every other store module: `conversation_store.ts`, `conversation_category_store.ts`, `custom_style_store.ts`, `meeting_store.ts`, `notebook_store.ts`, `session_state_store.ts`, `technical_config_storage.ts`, `tool_result_store.ts`, `usage_records_store.ts`, `user_database_deletion.ts`, `user_deletion.ts`, `user_store.ts`. No validator is written for any of them here.
- `src/storage/user_database_deletion.ts` — `delete_user_database_records` deletes the user's person-information row raw inside its multi-store transaction, alongside the notebook delete and the meetings prefix range. It stays exactly as it is, including `assert_usable_user_id`, until Step 5 moves the whole module onto the handle. It remains on the boundary allowlist under the Step 5 group.
- `src/dev/notebook_dump_console_helper.ts` — `read_all_person_information` reads the whole store raw through `open_thinking_machines_database` and `await_request` and casts the result to `Stored_person_information[]`. `src/dev/` is permanently allowlisted by the master plan's decision, and the module is not changed.
- The four consumers of the store's exports: `initialize_meet_otis_step` in `src/pages/onboarding/meet_otis_step.ts` (its `null` check is now correct by construction, so it is left alone), `create_person_information_dispatch` in `src/otis/person_information_tool.ts`, `build_user_context_for_current_user` in `src/otis/otis_user_context.ts`, and `read_listener_taste` in `src/thinking_visuals/thinking_visual_content.ts`. `src/otis/recall_message.ts` imports `person_information_heading` only.
- The five catch sites named under "The halt" in the master plan: `handle_send` in `src/pages/prompt_box.ts`; the initial-load catch, the `submit_new_turn` catch, and the `run_pending_turn` catch in `src/pages/onboarding/meet_otis_step.ts`; the catch in `resume_unfinished_turn` in `src/pages/conversation_page.ts`. Confirmed below under "The catch sites".
- `src/backup/` — `persistence_sweep.ts` enumerates the object stores at runtime and picks this store up without naming it; `backup_archive.ts` walks its records generically. Step 6 touches `restore_backup.ts`, not this step.
- `src/diagnostics/` — the separate `thinking_machines_log` database and the logging flag stay raw.
- `src/dev/` — the reset helper, the dump helpers, and the gallery stay raw.
- `src/main.ts`, `src/storage_failure_halt.ts`, `src/storage_failure_notice.ts` — the halt is installed and worded by Step 1 and is used unchanged here.
- `package.json`, `vite.config.ts`, `tsconfig.json` — no dependency, no alias, no test configuration changes. `fake-indexeddb` is already a dev dependency.
- `documentation/` — Step 7 owns every documentation change. See Documentation below.
- `Status.md` and `documentation/roadmap_and_milestones.md` — the session model's, never an agent's.

### `src/storage/person_information_store.ts`

The module's imports become: `person_information_store_name` from `./indexed_db`; `put_record` and `read_record` from `./seam/database_seam`; `expect_non_empty_string`, `expect_object`, `expect_string`, `join_field_path`, and the type `Record_validator` from `./seam/record_validation`. The imports of `await_request`, `open_thinking_machines_database`, and `run_write_transaction` go.

`person_information_heading` and the `Stored_person_information` interface keep their current text and shape and are not touched.

The validator, beside the interface, in the constructing style the master plan fixes:

```ts
export const validate_stored_person_information: Record_validator<Stored_person_information> = (
  value,
  field_path_prefix = "",
) => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  return {
    user_id: expect_non_empty_string(record.user_id, join_field_path(field_path_prefix, "user_id")),
    content: expect_string(record.content, join_field_path(field_path_prefix, "content")),
  };
};
```

The whole value goes through `expect_object` first, named `record` when the seam calls the validator with no prefix, so a failure on the whole value composes into the seam's location as `field "record"`; then each field goes through its own block with `join_field_path`, and the function returns a fresh object of the interface type. A field added to `Stored_person_information` later fails `tsc` inside this function, which is the point of the constructing style.

`read_person_information` keeps its signature `(user_id: string): Promise<string | null>`. Its body is one `read_record` call with `store_name: person_information_store_name`, `key: user_id`, and `validate: validate_stored_person_information`, and it returns `null` when the seam returns `null` and the record's `content` otherwise. The `?? null` on the content goes: the seam distinguishes absence from a record whose `content` field failed, so the only `null` left is absence. This is M1 closed.

`write_person_information` keeps its signature `(user_id: string, content: string): Promise<void>`. Its body is one `put_record` call with `store_name: person_information_store_name`, `record: { user_id, content }`, and `validate: validate_stored_person_information`. The seam validates and then puts the caller's record, so the stored shape is unchanged.

Neither function opens or closes the database; `read_record` and `put_record` each open, run one transaction, and close in a `finally`, exactly as the module does today.

Failure behaviour, all of it from the seam and none of it written in this module: an unusable `user_id` on the read raises a `Storage_failure` whose location reads `the record "<user_id>" in store "person_information"`; a stored record that fails the validator raises one whose location appends `, field "content"` and whose detail is the validator's own sentence; an empty `user_id` on the write fails the validator at the `user_id` field before the put is issued. In every case `report_storage_failure` in `src/storage/seam/storage_failure.ts` calls the registered halt handler once and then throws, so the caller cannot undo the halt.

Comments in this file: none. Every rule in it is visible in the code.

### `tests/storage/seam_boundary.test.ts`

Three edits, no others.

- Delete the allowlist entry `"src/storage/person_information_store.ts"`.
- Delete the comment line `// Removed by Step 2.` that grouped it, since the group is now empty.
- Update the header comment above the array, which states the number of entries in words, from twenty-one to twenty.

The entry cannot be left in place: the test's third assertion fails when an allowlist entry no longer matches any forbidden pattern, and after this step the store matches none. That is the ratchet, and it is what makes the allowlist shrink-only.

### Documentation

No file under `documentation/` changes in this step. The master plan assigns every documentation change to Step 7, where `documentation/platform/data_and_storage.md` gains the seam section and its "Unreadable stored data" section gains the mid-session halt, and `documentation/platform/technology.md`'s Testing section gains the boundary test and the harness. `documentation/otis/notebook.md`'s "Person information" section describes the store as one record per user of `user_id` plus `content` and the tool as a write-only operation; both statements stay true after this step, so nothing there needs correcting either now or at the close.

`Status.md` and `documentation/roadmap_and_milestones.md` are updated by the session model, never by an agent.

### Tests

The new file is `tests/storage/person_information_store.test.ts`. `fake-indexeddb/auto` is its first line; `describe`, `it`, `expect`, and `beforeEach` are imported from `vitest` explicitly; the source is imported through the `@src` alias, as `@src/storage/person_information_store`, `@src/storage/indexed_db`, and `@src/storage/seam/storage_failure`. `fake-indexeddb` is not added to any global setup.

Seeding and isolation:

- A malformed record is seeded raw: the test imports `open_thinking_machines_database` and `person_information_store_name` from `@src/storage/indexed_db`, opens the database, puts the malformed object into the `person_information` store in a `readwrite` transaction, resolves on the transaction's `oncomplete`, and closes the database. The boundary test scans `src/**/*.ts` only, so a test file may import the opener.
- Each case starts from an empty database: a `beforeEach` deletes the database through `indexedDB.deleteDatabase` and awaits its `onsuccess` before the case runs, resolving on `onblocked` as well, as `reset_database` in `tests/storage/seam/database_seam.test.ts` does. That helper is private to its file and stays so; the new test file carries its own copy, and `tests/storage/seam/database_seam.test.ts` is not changed.
- A `beforeEach` also registers a counting halt handler through `register_storage_failure_handler`, and the cases that assert a failure check the count. The file clears it through `clear_storage_failure_handler` in its teardown, so no handler leaks into another file.

Behaviours asserted:

- `read_person_information` returns `null` for a `user_id` that has no record.
- A record written by `write_person_information` reads back with the same content, and the empty string is one of the contents asserted, because that is what `initialize_meet_otis_step` seeds.
- A write followed by a read round-trips, and a second write over the same `user_id` replaces the content rather than adding a record.
- A stored record whose `content` field is missing raises a `Storage_failure` from `read_person_information`, the message names the field `content`, and the read does not return `null`. This is M1 closed and is the one assertion the step exists for.
- A stored record whose `content` is not a string — a number is enough — raises a `Storage_failure` the same way, naming the same field.
- A write with a non-string content needs no runtime test: `write_person_information` declares `content: string`, so the call fails `tsc` and the type system is the assertion. The test file states this in a comment at the write cases rather than casting around the signature to reach a runtime path that no caller can produce.
- The registered halt handler is called exactly once for one failing read, and the error the caller sees is the same `Storage_failure` the handler was given.
- An empty `user_id` raises a `Storage_failure` on both operations: on `read_person_information` from the seam's key check, and on `write_person_information` from the validator's `user_id` field. The write case also asserts that the store holds no record afterwards.

Behaviours to keep green without changing their files: `tests/otis/recall_message.test.ts` and `tests/otis/person_information_tool.test.ts` import only `person_information_heading` from the store module, which this step does not touch, and `tests/otis/otis_user_context.test.ts` tests the pure `assemble_user_context` and reaches no storage. None of the three needs a change, and none is in the verification list below.

The database-seam tests written in Step 1 use a test-local validator of the same shape as this record and do not import this module's validator, so they are unaffected.

### Verification

Run these as separate invocations, never chained and never in parallel.

- `npx tsc`
- `npx vitest run tests/storage/person_information_store.test.ts`
- `npx vitest run tests/storage/seam_boundary.test.ts`

Never `npm test`. The gate is `tsc` clean plus these two files green.

If `tsc` reports `Fatal process out of memory`, or many tests crash at once with no assertion behind them: stop and report. Do not retry.

### The catch sites

Confirmed against the code, unchanged by this step. In every case `report_storage_failure` in `src/storage/seam/storage_failure.ts` calls the halt handler before it throws, so by the time any of these catches runs the notice has already replaced the application root and the status text lands in a replaced root.

- The initial-load catch in `initialize_meet_otis_step` in `src/pages/onboarding/meet_otis_step.ts`. Its `try` wraps `read_person_information`, the conditional `write_person_information` seeding the empty string, and `read_meeting`; the catch assigns `String(caught_error)` to `initial_status_text`, which is rendered into the status line. This is the one site this step's read and write reach directly.
- The `run_pending_turn` catch in `src/pages/onboarding/meet_otis_step.ts`. Its `try` wraps `build_user_context_for_current_user`, which awaits `read_person_information` in `src/otis/otis_user_context.ts`, and `run_otis_turn`, whose tool loop reaches `write_person_information` through `create_person_information_dispatch` in `src/otis/person_information_tool.ts`. The catch writes `text.conversation.thinking_interrupted` plus the error message.
- `handle_send` in `src/pages/prompt_box.ts`. Its `try` wraps `execute_pending_turn` only; the `await append_turn_to_conversation(...)` above it is outside the `try`, which is the conversation store's concern in Step 3, not this step's. `execute_pending_turn_unguarded` in `src/otis/conversation_turn.ts` awaits `build_user_context_for_current_user` and passes `otis_tool_bundles(current_user.user_id)` from `src/otis/tool_composition.ts`, which includes `person_information_tool_bundle`, into `run_otis_turn`; the dispatch is awaited in `drive_tool_loop` in `src/anthropic/anthropic_client_seam.ts` with no `try` around it, so a rejection propagates to this catch, which calls `on_reply_failed` with the message.
- The catch in `resume_unfinished_turn`, nested inside `initialize_conversation_page` in `src/pages/conversation_page.ts`, around its `execute_pending_turn` call. It reaches this store by the same two paths as `handle_send` and renders the waiting area as `failed` with the detail.
- The `submit_new_turn` catch in `src/pages/onboarding/meet_otis_step.ts` is the fifth of the master plan's sites. Its `try` wraps `append_meeting_turn` only, which is the meeting store, so it cannot see a `Storage_failure` from this store until Step 5 moves that store. It is listed here for completeness and is not changed.

One further path is not a catch site and is named so the reviewer does not look for one: `read_listener_taste` in `src/thinking_visuals/thinking_visual_content.ts` awaits `read_person_information`, is awaited by `build_soundscape_context`, and reaches the UI through `request_soundscape` in `build_thinking_visual_context`, which `start()` in `create_soundscape` in `src/thinking_visuals/visuals/soundscape.ts` calls as `void context.request_soundscape().then(...)` with no rejection handler. A `Storage_failure` there becomes an unhandled rejection that `install_uncaught_error_logging` logs, after the halt has already replaced the root. Nothing is added there, per the master plan's rule that no catch site is changed.

### Risks and open points

- The step narrows what `null` means but cannot narrow what a caller does with it. `render_person_section` in `src/otis/recall_message.ts` renders the empty-state placeholder for both `null` and the empty string, and `render_recall_message` returns `null` when `person_information` is `null` and there are no page titles. That behaviour is unchanged and is correct for an absent record; the reviewer should confirm it is the intended reading now that `null` can no longer mean a damaged record.
- The orphan-row write is not closed here. A turn still in flight for a user deleted in another tab can reach `write_person_information` through `create_person_information_dispatch` after `delete_user_database_records` has removed the row, which re-creates it as an orphan. This is accepted in `Tasks/user_management.md` and is a lifecycle defect, not a storage defect; the seam validates and writes what it is given.
- The empty-`user_id` behaviour change is the one observable change outside the M1 path. No caller can produce it today, per the guards named under "Chosen by this plan", but a reviewer should check that list against the code rather than take it on trust.
- `src/dev/notebook_dump_console_helper.ts` keeps reading the store raw and keeps its `as IDBRequest<Stored_person_information[]>` cast, so a record that this store now refuses still dumps in the console helper without complaint. That asymmetry is deliberate — `src/dev/` is permanently allowlisted — and is worth stating once so it is not mistaken for an oversight later.
- The round-trip assertions run against `fake-indexeddb`, not against a browser. The operations this step uses are a keyed `get` and a `put` on a store with a string key path, which is the least exotic part of the API, so the risk is low; the browser-side checks worth doing at the close are the prefix-delete range and the halt reaching the exported diagnostics log, both recorded in the Step 1 plan.
- The header count in `tests/storage/seam_boundary.test.ts` is prose that duplicates a fact the array already states. This step updates it as found; whether a later step replaces it with an assertion on the array's length rather than a comment is the reviewer's call, and is outside this step's scope.
