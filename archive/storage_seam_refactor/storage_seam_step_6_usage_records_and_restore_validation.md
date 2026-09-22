# Storage seam, Step 6 — usage records and restore validation

Step 6 moves the last store module onto the seam built in Step 1 and makes the restore refuse an archive whose records fail the same validators. `src/storage/usage_records_store.ts` gains the constructing validator for `Usage_record` and a second validator for the ledger the entry holds, and expresses `read_usage_records` through `read_JSON_entry`, `append_usage_record` through `mutate_JSON_entry` with `create`, and `clear_usage_records` through `remove_entry`. That closes M3: an unparseable ledger now raises instead of reading as the empty list, and the append that used to write that empty list back holding one record writes nothing at all. `src/backup/restore_backup.ts` gains one call, to a new module `src/backup/archive_validation.ts`, which runs every archived object-store record through that store's validator and every archived JSON localStorage entry through its validator, after `assert_store_sets_match` and before `confirm_overwrite`. A failure refuses the archive with an `Archive_validation_error` naming the store or the key and the field, in English, rendered by the branch of `describe_restore_failure` that already carries a detail. The validators are called as plain functions, never through a seam read, so a refused archive never reports to the halt handler and never replaces the running application. After this step the boundary test's allowlist loses `src/storage/usage_records_store.ts` and holds `src/backup/`, `src/diagnostics/`, `src/dev/`, and `src/storage/indexed_db.ts` as the schema module. Every existing export of every changed module keeps its name and its signature, so no consumer changes; `src/anthropic/record_model_usage.ts` is unchanged, as the master plan fixes.

Register: plain, precise engineering English. No line numbers anywhere in this plan; refer to files, functions, sections, and concepts by name.

## Decisions already made

### From `Tasks/storage_seam.md` — binding, not open to this plan or its reviewer

The step section, copied from the master plan:

> ### Step 6 — Usage records and restore validation
> - `src/storage/usage_records_store.ts`: the validator for `Usage_record`, `usage` by container only; `read_usage_records` through the JSON read; `append_usage_record` through the JSON mutate with `create`. `src/anthropic/record_model_usage.ts` is unchanged. Closes M3.
> - `src/backup/restore_backup.ts`: after `assert_store_sets_match` and before `confirm_overwrite`, every archived record of every store runs through that store's validator, and every archived JSON localStorage entry runs through its validator, the session-state entries matched by prefix. A failure is refused in the same class as the store-set mismatch and shown in the restore status line, in English. The string entries are not validated; their reads fall back by design. The validators are imported from the store modules; the direction backup to storage already exists.
> - The allowlist loses the usage module. `src/backup/` stays on it.
> Gate: `tsc` clean; the touched test files green.

The finding this step closes, copied from the master plan's "The open findings":

> - M3 — `read_usage_records` in `src/storage/usage_records_store.ts` returns an empty list on an unparseable value, and `append_usage_record` writes it back holding one record. Step 6.

The decisions from the master plan that this step rests on:

- Usage records are inside the halt rule. The earlier decision to keep them outside is withdrawn. The usage store moves through the seam. `src/anthropic/record_model_usage.ts` keeps its end-to-end guard, so a recording failure stays quiet there while the ledger is never overwritten. The diagnostics log database `thinking_machines_log` stays outside: it is a separate database and not user data.
- Restore validates before it overwrites. `restore_from_backup_file` runs every archived record and every archived JSON entry through the same validators after the store-set check and before the confirmation dialog, and refuses an archive that fails, the way it refuses a foreign store set. The validators throw a validation error that is not a storage failure; the seam wraps that error into the storage failure on a live read. A refused archive therefore never triggers the halt.
- The halt rule. A read that fails raises and names what could not be read. Nothing is written or deleted on that path. No migration, no repair, no fallback value.
- Absent is a value, unreadable is an error. A missing key reads as the empty list here, because the entry holds a list. An unparseable value or a value that fails its validator raises. No three-state result type.
- One unreadable record fails the whole read. `read_usage_records` returns every record validated, or raises.
- The halt is application-wide, mid-session as at boot. The seam reports to the handler registered at boot and then throws. A caller that catches the error cannot undo the halt.
- Validators are hand-written, shallow, and constructing. Each type gets one validator beside its declaration, in its store module, built field by field from the blocks in `src/storage/seam/record_validation.ts`, so a field added to the interface fails `tsc` inside the validator. SDK types validate by container only: `usage` is an object, nothing deeper.
- Validation runs on every read and on every write, inside the seam, with the same function.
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

1. The archive check lives in a new module `src/backup/archive_validation.ts`, not inside `src/backup/restore_backup.ts`, which gains one call. Reason: the check opens no database and touches no storage, so its own test file needs neither `fake-indexeddb` nor a live store set, and that is where nearly every assertion of this step sits — one validator table entry per store, one per JSON entry, one refusal shape. `restore_from_backup_file` keeps its shape as a four-step orchestration. The seven store imports and the three key constants stay out of the module that `tests/backup/restore_backup_control.test.ts` mocks wholesale with `vi.mock`. The alternative, all of it inside `restore_backup.ts`, is what the master plan's step sentence names literally, and the reviewer weighs the deviation.
2. The refusal is a new error class `Archive_validation_error`, exported from `src/backup/archive_validation.ts`, and it is rendered by the third branch of `describe_restore_failure` in `src/backup/restore_backup_control.ts`, `text.backup_restore.restore_failed(error.message)`. Reason: the refusal text must name the store or the key and the field, and the other two branches render fixed catalog strings that carry no detail — `text.backup_restore.not_a_backup` and `text.backup_restore.schema_mismatch`. Reusing `Persistence_schema_error` would render `schema_mismatch`, which says nothing about the field and is a false statement about an archive whose store set matched. The third branch already takes a detail, so no catalog work is needed and `src/backup/restore_backup_control.ts` does not change at all.
3. `Archive_validation_error`'s message mirrors `Storage_failure`'s wording in `src/storage/seam/storage_failure.ts`: the location, then the detail with its trailing period stripped, then the sentence stating that nothing was changed. Reason: one sentence shape for an unreadable stored value, whether it comes from live storage or from an archive, so a person who has seen the halt notice reads the restore refusal the same way. The field path appears both in the location and inside the detail, exactly as it does in a `Storage_failure`, because the detail is the `Record_validation_error`'s own message.
4. The store validators are called as plain functions inside `src/backup/archive_validation.ts`, and the module catches `Record_validation_error` itself. Reason: `report_storage_failure` in `src/storage/seam/storage_failure.ts` is called only by `parse_and_validate_entry` and `validate_entry_value` in `src/storage/seam/local_storage_seam.ts` and by `validate_or_report` in `src/storage/seam/database_seam.ts`. A validator invoked directly throws a `Record_validation_error` and nothing else, so no halt handler runs. That is what makes the master plan's "a refused archive therefore never triggers the halt" true in the code rather than only in the plan.
5. `users_storage_key` in `src/storage/user_store.ts` and `session_state_key_prefix` in `src/storage/session_state_store.ts` gain the `export` keyword, and nothing else in either file changes. Reason: the entry table needs the three JSON keys, and a key literal repeated in `src/backup/` would be a second source of truth for a persisted key that nothing would catch drifting. Exporting adds no new name; both constants keep the names they have.
6. An archived localStorage entry is matched to its validator by exact key for `thinking_machines.users` and `thinking_machines.usage_records` and by prefix for `thinking_machines.session_state.`; every other archived entry is skipped, neither validated nor refused. Reason: the master plan settles that the string entries are not validated because their reads fall back by design, and `read_backed_up_local_storage` in `src/backup/persistence_sweep.ts` enumerates at runtime, so an archive legitimately carries entries this module has never heard of. Refusing an unknown prefixed key would refuse an archive made by a build that added an entry, which is the store-set check's job for the database and nobody's job for localStorage, by decision.
7. An archived object store whose name has no entry in the validator table is refused with an `Archive_validation_error` naming that store. Reason: the seven live stores are fixed by `open_thinking_machines_database` in `src/storage/indexed_db.ts` and all seven are in the table, and `assert_store_sets_match` runs first, so this is unreachable through `restore_from_backup_file`. It exists so that a store added to the schema without a validator fails loudly at the first restore instead of restoring unchecked, which is the defect the halt rule exists to remove.
8. The two validator tables are `Map` instances, not object literals. Reason: both keys come out of the archive — a store name from an `indexed_db/<name>.json` path, an entry key from `local_storage.json` — and an object-literal lookup on a key such as `constructor` would answer with a function inherited from `Object.prototype`, which the check would then call as a validator.
9. The `Usage_record` validator checks `recorded_at`, `purpose`, `model`, and `message_id` with `expect_non_empty_string`, `round` with `expect_number`, `conversation_id` with `expect_optional_non_empty_string` and a conditional spread, and `usage` with `expect_object` cast to `Usage`. Reasons, per field: `recorded_at` is the ledger's ordering field and is always written by `new Date().toISOString()` in `record_model_usage`; `purpose` is the label `build_usage_report` and the console line group and print by, and the three call sites pass the literals `"call_model"`, `"single_shot"`, and `"tool_turn"`; `model` is the prefix lookup key in `find_model_price` in `src/anthropic/usage_analysis.ts`, so an empty one silently makes the record unpriced; `message_id` is the record's only link back to the response it measures; `round` is a plain count with zero as a legitimate value; `conversation_id` is the grouping key of `by_conversation` in `build_usage_report` and `record_model_usage` adds it only when truthy, so an empty one can never be written and would group an anonymous record under the empty string; `usage` is `Anthropic.Beta.BetaUsage`, an SDK type the master plan fixes as container-only.
10. The two validators are named `validate_usage_record` and `validate_usage_record_ledger`. Reason: the convention Steps 2 to 5 kept is `validate_` plus the validated type name lower-cased, and `Usage_record` carries no `Stored_` prefix, so its validator does not either. The array validator follows `validate_stored_user_roster` in `src/storage/user_store.ts`, naming the container rather than pluralising the element; "ledger" is the master plan's own word for this entry. Both are exported: the ledger validator is what `src/backup/archive_validation.ts` imports, and the element validator is the natural unit for the corruption cases.
11. `usage_records_storage_key` is exported from `src/storage/usage_records_store.ts`, for the reason under decision 5.
12. The conditional spread for `conversation_id` sits in the interface's declaration position inside the constructed object, not at the end. Reason: the stored key order of a record has two sources and they have to agree. The record being appended is serialised as `record_model_usage` in `src/anthropic/record_model_usage.ts` built it, in the interface's declaration order: `mutate_JSON_entry` in `src/storage/seam/local_storage_seam.ts` serialises the array its `change` callback mutated, and the callback pushes the caller's object, so the value `validate_entry_value` returns is discarded and only a throw from it matters. A record already in the ledger is serialised as `validate_usage_record` reconstructed it, because `parse_and_validate_entry` returns the validator's value and the next append rewrites that. `mutate_JSON_entry` therefore normalises the key order of the records it re-read, not of the one it appends. Placing the spread third makes the reconstructed order equal to the order `record_model_usage` writes a record in, so an append does not reorder the keys of every record before it.
13. `assert_archived_state_valid` validates the object stores first and the localStorage entries second. Reason: the ordering decides only which failure is reported when an archive is damaged in both places, and the object stores hold the conversations, which is what an overwrite would destroy; it is also the order `restore_from_backup_file` replaces them in.
14. `src/anthropic/record_model_usage.ts` is unchanged, as the master plan fixes, and its `try`/`catch` becomes a sixth site that can see a `Storage_failure`. The path is traced under "The catch sites" and the consequence is recorded under "Risks and open points" rather than resolved here, because the master plan names the module as unchanged.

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

- `src/backup/archive_validation.ts` — the two validator tables, `Archive_validation_error`, and `assert_archived_state_valid`.
- `tests/backup/archive_validation.test.ts` — new, pure, no database.
- `tests/backup/restore_backup.test.ts` — new, against `fake-indexeddb`.

Changed files:

- `src/storage/usage_records_store.ts` — the exported key constant, the two validators, the three operations, the import list.
- `src/storage/user_store.ts` — `users_storage_key` gains the `export` keyword. Nothing else.
- `src/storage/session_state_store.ts` — `session_state_key_prefix` gains the `export` keyword. Nothing else.
- `src/backup/restore_backup.ts` — one import, one call, one clause in the doc comment.
- `tests/storage/usage_records_store.test.ts` — replaced.
- `tests/storage/seam_boundary.test.ts` — one allowlist entry and its group comment removed, the header count updated.

Deliberately not changed:

- The storage shape. `thinking_machines.usage_records` keeps its name and holds the same array of the same records; `thinking_machines.users` and `thinking_machines.session_state.<user_id>` keep their names and shapes. No object store, index, key path, key, or persisted field changes. The database version constant in `src/storage/indexed_db.ts` stays at one.
- `src/storage/seam/storage_failure.ts`, `src/storage/seam/record_validation.ts`, `src/storage/seam/local_storage_seam.ts`, `src/storage/seam/database_seam.ts` — all four untouched. This step uses `read_JSON_entry`, `mutate_JSON_entry`, and `remove_entry` from the local storage seam, the validation blocks `expect_array`, `expect_non_empty_string`, `expect_number`, `expect_object`, `expect_optional_non_empty_string`, `join_field_path`, and the types `Record_validator` and `Record_validation_error`, all as they stand. No new block is added and no seam operation is added; see Risks for the one place the seam's shape steers this step's code.
- `src/anthropic/record_model_usage.ts` — unchanged, as the master plan fixes. `record_model_usage` keeps its `try`/`catch` and its `console.warn`, and keeps building the record in the same field order.
- `src/anthropic/usage_analysis.ts` — unchanged. It imports `Usage_record` as a type only, and the interface keeps its shape.
- `src/dev/usage_report_console_helper.ts` — unchanged. `read_usage_records` and `clear_usage_records` keep their names, signatures, and return types. `src/dev/` stays permanently on the boundary allowlist.
- `src/anthropic/call_model.ts` and `src/anthropic/anthropic_client_seam.ts` — unchanged. The three `record_model_usage` call sites keep their arguments; see "The catch sites".
- `src/backup/restore_backup_control.ts` — unchanged. `build_restore_backup_control` and `describe_restore_failure` keep their bodies word for word; the new error class falls into the branch that already renders any other error with its detail.
- `src/backup/persistence_sweep.ts` — unchanged. `read_backed_up_local_storage`, `replace_backed_up_local_storage`, `read_all_object_stores`, `read_live_object_store_names`, `assert_store_sets_match`, and `replace_all_object_stores` keep their bodies; `src/backup/` keeps its raw storage access and stays on the boundary allowlist.
- `src/backup/backup_archive.ts` — unchanged. `parse_backup_archive`, `build_backup_archive`, `rehydrate_blobs`, and `externalise_blobs` keep their bodies, and `Persisted_state` keeps `local_storage: Record<string, string>` and `object_stores: Record<string, unknown[]>`.
- `src/backup/create_backup.ts` — unchanged.
- `src/localisation/` — no catalog work. `text.backup_restore.not_a_backup`, `text.backup_restore.schema_mismatch`, and `text.backup_restore.restore_failed` keep their names and their contracts in `src/localisation/UI_strings_contract.ts`.
- Every store module except the usage store: `src/storage/conversation_store.ts`, `src/storage/conversation_category_store.ts`, `src/storage/custom_style_store.ts`, `src/storage/notebook_store.ts`, `src/storage/meeting_store.ts`, `src/storage/person_information_store.ts`, `src/storage/tool_result_store.ts`, `src/storage/technical_config_storage.ts`, `src/storage/user_database_deletion.ts`, `src/storage/user_deletion.ts`. Their validators are imported by `src/backup/archive_validation.ts` and none of them changes. `src/storage/user_store.ts` and `src/storage/session_state_store.ts` change by one keyword each and by nothing else.
- `src/storage/indexed_db.ts` — unchanged. The schema, the version constant, `open_thinking_machines_database`, `run_write_transaction`, `await_request`, and every store and index name constant stay, and the module stays on the boundary allowlist as the schema module.
- The five catch sites named under "The halt" in the master plan: the `try` around `execute_pending_turn` in `handle_send` in `src/pages/prompt_box.ts`; the initial-load catch, the `submit_new_turn` catch, and the `run_pending_turn` catch in `src/pages/onboarding/meet_otis_step.ts`; the catch in `resume_unfinished_turn` in `src/pages/conversation_page.ts`. Confirmed below under "The catch sites". No catch is added anywhere.
- `src/main.ts`, `src/storage_failure_halt.ts`, `src/storage_failure_notice.ts` — unchanged. The halt is installed and worded by Step 1 and is used as it stands.
- `src/pages/backup_restore_page.ts` — unchanged. It mounts the control, which keeps its export.
- `src/diagnostics/` — the separate `thinking_machines_log` database and the `otis_logging_enabled` flag stay raw and permanently allowlisted.
- `package.json`, `vite.config.ts`, `tsconfig.json` — no dependency, no alias, no test configuration change.
- `documentation/` — Step 7 owns every documentation change. See Documentation below.
- `Status.md` and `documentation/roadmap_and_milestones.md` — the session model's, never an agent's.

### The order and the passes

One implementation pass, one `tsc` at its end, then one test pass. The implementer works the five source files in this order:

1. `src/storage/usage_records_store.ts`
2. `src/storage/user_store.ts`
3. `src/storage/session_state_store.ts`
4. `src/backup/archive_validation.ts`
5. `src/backup/restore_backup.ts`

One ordering constraint lives in the code: `src/backup/archive_validation.ts` imports `usage_records_storage_key` and `validate_usage_record_ledger` from the usage store and the two key constants from the user store and the session state store, so all three come first. `src/backup/restore_backup.ts` imports the new module, so it comes last. `noUnusedLocals` is on in `tsconfig.json`, so every import a file stops using goes in the same edit as the code that used it.

### `src/storage/usage_records_store.ts`

#### The whole module

```ts
import type { Usage } from "../anthropic/anthropic_types";
import { mutate_JSON_entry, read_JSON_entry, remove_entry } from "./seam/local_storage_seam";
import {
  expect_array,
  expect_non_empty_string,
  expect_number,
  expect_object,
  expect_optional_non_empty_string,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";

export const usage_records_storage_key = "thinking_machines.usage_records";

export interface Usage_record {
  recorded_at: string;
  purpose: string;
  conversation_id?: string;
  round: number;
  model: string;
  message_id: string;
  usage: Usage;
}

export const validate_usage_record: Record_validator<Usage_record> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const conversation_id = expect_optional_non_empty_string(
    record.conversation_id,
    join_field_path(field_path_prefix, "conversation_id"),
  );
  return {
    recorded_at: expect_non_empty_string(record.recorded_at, join_field_path(field_path_prefix, "recorded_at")),
    purpose: expect_non_empty_string(record.purpose, join_field_path(field_path_prefix, "purpose")),
    // An optional field is added only when the stored record carries it, and it is added where the interface declares it: a record already in the ledger is re-read through this function and rewritten in the order it is built here, so that order has to match the order `record_model_usage` builds a record in.
    ...(conversation_id === undefined ? {} : { conversation_id }),
    round: expect_number(record.round, join_field_path(field_path_prefix, "round")),
    model: expect_non_empty_string(record.model, join_field_path(field_path_prefix, "model")),
    message_id: expect_non_empty_string(record.message_id, join_field_path(field_path_prefix, "message_id")),
    usage: expect_object(record.usage, join_field_path(field_path_prefix, "usage")) as unknown as Usage,
  };
};

export const validate_usage_record_ledger: Record_validator<Usage_record[]> = (value, field_path_prefix = "") =>
  expect_array(value, field_path_prefix === "" ? "record" : field_path_prefix).map((entry, index) =>
    validate_usage_record(entry, `${field_path_prefix}[${index}]`),
  );

export function append_usage_record(record: Usage_record): void {
  mutate_JSON_entry({
    key: usage_records_storage_key,
    validate: validate_usage_record_ledger,
    create: () => [],
    change: (records) => {
      records.push(record);
      return "changed";
    },
  });
}

export function read_usage_records(): Usage_record[] {
  return read_JSON_entry({ key: usage_records_storage_key, validate: validate_usage_record_ledger }) ?? [];
}

export function clear_usage_records(): void {
  remove_entry({ area: "local_storage", key: usage_records_storage_key });
}
```

This is M3 closed. `read_usage_records` no longer swallows a `JSON.parse` throw and no longer answers the empty list for a value that is not an array: `read_JSON_entry` returns `null` only for an absent key, which the `?? []` turns into the empty list, and everything else goes through `parse_and_validate_entry`, which reports the failure to the halt handler and throws a `Storage_failure`. `append_usage_record` no longer reads through `read_usage_records` and writes the result back: `mutate_JSON_entry` parses, validates, runs the change, validates again, and writes inside one call, so a ledger it could not read is never overwritten. On an absent entry the `create` callback answers the empty list, the change pushes the record, the seam validates and writes, and the outcome is `created`; that outcome is not inspected, because there is nothing for this store to decide on it — the record is in the ledger either way. The `as unknown as Usage` cast is the pattern `validate_stored_conversation` in `src/storage/conversation_store.ts` uses for `conversation_opening`: `expect_object` returns `Record<string, unknown>`, which an SDK interface is not assignable from or to, and the cast names no `Stored_` type, so the boundary test does not see it.

The field path a failure names comes from the two prefixes composed: `validate_usage_record_ledger` is called by the seam with no prefix, so `expect_array` reports `record`, and each element is validated with the prefix `[0]`, `[1]`, and so on, so a missing `model` in the first record reports `field "[0].model"` and the seam composes `the storage entry "thinking_machines.usage_records", field "[0].model"`. That is the same composition `validate_stored_user_roster` produces for the roster.

### `src/storage/user_store.ts`

One keyword. The declaration becomes:

```ts
export const users_storage_key = "thinking_machines.users";
```

The two neighbouring constants `current_user_id_storage_key` and `onboarding_user_id_storage_key` stay module-private, because nothing outside the module needs them: they name string entries, which are not validated. Every function, every comment, and the two validators in this file stay word for word.

### `src/storage/session_state_store.ts`

One keyword. The declaration becomes:

```ts
export const session_state_key_prefix = "thinking_machines.session_state.";
```

The comment above it, which explains why the session state is in localStorage rather than IndexedDB, stays word for word. Every function and the validator in this file stay word for word.

### `src/backup/archive_validation.ts`

#### The whole module

```ts
import { validate_stored_conversation } from "../storage/conversation_store";
import { validate_stored_conversation_category } from "../storage/conversation_category_store";
import { validate_stored_custom_style } from "../storage/custom_style_store";
import {
  conversation_categories_store_name,
  conversations_store_name,
  custom_styles_store_name,
  meetings_store_name,
  notebooks_store_name,
  person_information_store_name,
  tool_results_store_name,
} from "../storage/indexed_db";
import { validate_stored_meeting } from "../storage/meeting_store";
import { validate_stored_notebook } from "../storage/notebook_store";
import { validate_stored_person_information } from "../storage/person_information_store";
import { Record_validation_error, type Record_validator } from "../storage/seam/record_validation";
import { session_state_key_prefix, validate_stored_session_state } from "../storage/session_state_store";
import { validate_stored_tool_result } from "../storage/tool_result_store";
import { usage_records_storage_key, validate_usage_record_ledger } from "../storage/usage_records_store";
import { users_storage_key, validate_stored_user_roster } from "../storage/user_store";
import type { Persisted_state } from "./backup_archive";

/**
 * An archive is checked against the same validators the live stores read through, before the person is asked whether to overwrite anything.
 * The validators are called here as plain functions rather than through a storage read, so a failure raises this module's own error and never reports to the halt handler: a refused archive leaves the running application exactly as it was.
 */

/** An archived record or an archived JSON entry does not satisfy the validator its store or its key reads through. */
export class Archive_validation_error extends Error {
  readonly location: string;

  constructor(parts: { location: string; detail: string; cause?: unknown }) {
    // The detail may be a validation error's own message, which is a full sentence, so its closing period is dropped before this sentence adds its own.
    const detail = parts.detail.replace(/\.$/, "");
    super(
      `The backup was refused: ${parts.location} could not be read: ${detail}. Nothing was restored and nothing was changed.`,
      parts.cause === undefined ? undefined : { cause: parts.cause },
    );
    this.name = "Archive_validation_error";
    this.location = parts.location;
  }
}

// Both lookup keys come out of the archive, so a Map rather than an object literal: a store named "constructor" would find a function on Object.prototype and the check would call it as a validator.
const object_store_validators = new Map<string, Record_validator<unknown>>([
  [conversations_store_name, validate_stored_conversation],
  [conversation_categories_store_name, validate_stored_conversation_category],
  [notebooks_store_name, validate_stored_notebook],
  [person_information_store_name, validate_stored_person_information],
  [meetings_store_name, validate_stored_meeting],
  [custom_styles_store_name, validate_stored_custom_style],
  [tool_results_store_name, validate_stored_tool_result],
]);

const JSON_entry_validators = new Map<string, Record_validator<unknown>>([
  [users_storage_key, validate_stored_user_roster],
  [usage_records_storage_key, validate_usage_record_ledger],
]);

export function assert_archived_state_valid(state: Persisted_state): void {
  assert_archived_records_valid(state.object_stores);
  assert_archived_entries_valid(state.local_storage);
}

function assert_archived_records_valid(object_stores: Record<string, unknown[]>): void {
  for (const [store_name, records] of Object.entries(object_stores)) {
    const validate = object_store_validators.get(store_name);
    if (validate === undefined) {
      // Unreachable through a restore, which matches the store sets first; it is here so a store added to the schema without a validator is refused instead of restored unchecked.
      throw new Archive_validation_error({
        location: `the archived store "${store_name}"`,
        detail: "this build has no validator for that store",
      });
    }
    records.forEach((record, index) => {
      run_validator(`the archived record ${store_name}[${index}]`, record, validate);
    });
  }
}

function assert_archived_entries_valid(entries: Record<string, string>): void {
  for (const [key, raw_value] of Object.entries(entries)) {
    const validate = JSON_entry_validator_for(key);
    if (validate === undefined) continue;
    const location = `the archived entry "${key}"`;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw_value);
    } catch (caught_error) {
      throw new Archive_validation_error({
        location,
        detail: caught_error instanceof Error ? caught_error.message : String(caught_error),
        cause: caught_error,
      });
    }
    run_validator(location, parsed, validate);
  }
}

// An entry with no validator is left alone: the string entries fall back on read by design, and the sweep enumerates at runtime, so an archive legitimately carries entries this module has never heard of.
function JSON_entry_validator_for(key: string): Record_validator<unknown> | undefined {
  if (key.startsWith(session_state_key_prefix)) return validate_stored_session_state;
  return JSON_entry_validators.get(key);
}

function run_validator(location: string, value: unknown, validate: Record_validator<unknown>): void {
  try {
    validate(value);
  } catch (caught_error) {
    if (caught_error instanceof Record_validation_error) {
      throw new Archive_validation_error({
        location: `${location}, field "${caught_error.field_path}"`,
        detail: caught_error.message,
        cause: caught_error,
      });
    }
    throw caught_error;
  }
}
```

`Record_validator<unknown>` accepts every store's validator, because `Record_validator<Record_type>` returns `Record_type` and every type is assignable to `unknown`; the constructed values are discarded, since this module decides only whether the archive is readable. The validators are exactly the ones the live stores read through, so the archive is held to the same standard as storage and nothing can be restored that a later read would refuse. `rehydrate_blobs` in `src/backup/backup_archive.ts` turns every archived blob reference back into a real `Blob` before the records reach this module, so `expect_blob` inside `validate_stored_custom_style` sees a `Blob` and a custom style passes.

The module names no forbidden identifier — no `localStorage`, `sessionStorage`, `indexedDB`, `IDB` type, `open_thinking_machines_database`, and no `as Stored_` cast — so it needs no entry on the boundary allowlist whether that list names `src/backup/` as a folder or its files one by one.

### `src/backup/restore_backup.ts`

#### The whole module

```ts
import { assert_archived_state_valid } from "./archive_validation";
import { parse_backup_archive } from "./backup_archive";
import {
  assert_store_sets_match,
  read_live_object_store_names,
  replace_all_object_stores,
  replace_backed_up_local_storage,
} from "./persistence_sweep";

export type Restore_outcome = "restored" | "cancelled";

/**
 * The archive is parsed, checked against the live schema, and run through the store validators before the user is asked anything, so neither a broken file nor an archive holding a record the app could not read afterwards ever reaches the overwrite question.
 * Storage is untouched until the confirmation; the object stores are replaced first, in one transaction, and localStorage only once that has landed.
 */
export async function restore_from_backup_file(
  file: File,
  confirm_overwrite: (created_at: Date) => boolean,
): Promise<Restore_outcome> {
  const parsed = parse_backup_archive(new Uint8Array(await file.arrayBuffer()));
  assert_store_sets_match(await read_live_object_store_names(), Object.keys(parsed.state.object_stores));
  assert_archived_state_valid(parsed.state);
  if (!confirm_overwrite(parsed.created_at)) return "cancelled";
  await replace_all_object_stores(parsed.state.object_stores);
  replace_backed_up_local_storage(parsed.state.local_storage);
  return "restored";
}
```

Nothing in storage is touched before the confirmation. `parse_backup_archive` works on the file's bytes in memory. `read_live_object_store_names` opens the database, reads `objectStoreNames`, and closes it in its `finally`, opening no transaction. `assert_store_sets_match` compares two string sets. `assert_archived_state_valid` reads only the parsed value. The first write of any kind is `replace_all_object_stores`, which runs after `confirm_overwrite` returned true. A refusal from any of the three checks therefore leaves both the database and localStorage exactly as they were, which is the property the master plan's "Restore validates before it overwrites" asks for.

The order of the two checks is fixed and matters: `assert_store_sets_match` first, so an archive from a different version of the app is still refused as a schema mismatch rather than as a validation failure of a store this build happens to share with it, and `assert_archived_state_valid` second, on an archive already known to carry exactly this build's stores.

### Documentation

No file under `documentation/` changes in this step. The master plan assigns every documentation change to Step 7.

The statements Step 7 must carry, none corrected here.

`documentation/platform/data_and_storage.md`, "Unreadable stored data", states that the rule "deliberately does not cover the diagnostics log or the usage records, which are not user data; a failure there stays quiet rather than stopping the application". After this step that sentence is false for the usage records: they are inside the rule, an unreadable ledger raises a `Storage_failure` and halts the application, and the only thing that stays quiet is `record_model_usage`'s own guard, which keeps the recording from affecting the turn it observes while the ledger is never overwritten. Only `thinking_machines_log` stays outside.

The same file's localStorage bullet for `thinking_machines.usage_records` can name the validator and the fact that the entry is now read and written through the seam like every other store.

The same file's "Restore" section states that "the archive is parsed and checked in memory before the user is asked anything" and then names only the two existing refusals. Step 7 adds the third: after the store-set check and before the confirmation, every archived record runs through its store's validator and every archived JSON entry through its key's validator, the session-state entries matched by prefix; a failure refuses the archive naming the store or the key and the field, in English, and the refusal never halts the application because the validators are called directly and not through a storage read. It also states that the string entries are not validated, because their reads fall back by design.

The same file's "Backup and restore" section lists the modules under `src/backup/`; `archive_validation.ts` joins them.

The seam section Step 7 already plans states the closing allowlist. After this step it holds `src/backup/`, `src/diagnostics/`, `src/dev/`, and `src/storage/indexed_db.ts`, and no store module.

`documentation/platform/technology.md`, Testing, gains the two new backup test files if that section enumerates test files; Step 7 checks whether it does before adding anything.

`Status.md` and `documentation/roadmap_and_milestones.md` are updated by the session model, never by an agent.

### Tests

This section is the test agent's whole specification. The test agent writes the tests from it and from the new code, and reports a test that fails against the code as a finding rather than changing the source.

Where a case has to hand a deliberately malformed value to a typed function, the test builds the value as `unknown` and casts at the call site; that is allowed in a test file and reaches no source module. Source is imported through the `@src` alias throughout. `describe`, `it`, `expect`, `beforeEach`, `afterEach`, and `vi` are imported from `vitest` explicitly.

#### `tests/storage/usage_records_store.test.ts` — replaced

The existing file has four cases and is treated as replaceable; the new file covers all four and adds the rest. It needs no database and imports no `fake-indexeddb`: the usage store touches localStorage only.

The harness, on the pattern of `tests/storage/user_store.test.ts` and `tests/storage/session_state_store.test.ts`:

- `beforeEach` clears `window.localStorage` and registers a counting halt handler through `register_storage_failure_handler` from `@src/storage/seam/storage_failure`; `afterEach` clears it through `clear_storage_failure_handler`. Every case asserts the handler's call count.
- `Storage_failure` is imported from the same module for the `instanceof` assertions.
- `usage_records_storage_key`, `read_usage_records`, `append_usage_record`, `clear_usage_records`, `validate_usage_record`, and `validate_usage_record_ledger` are imported from `@src/storage/usage_records_store`.
- A `usage_record` helper builds a full record and takes an overrides object: `{ recorded_at: "2026-01-01T00:00:00.000Z", purpose: "call_model", round: 0, model: "claude-sonnet-5", message_id: "msg_1", usage: { input_tokens: 1, output_tokens: 2 } as Usage }`, with `Usage` imported as a type from `@src/anthropic/anthropic_types`, as the existing file does.
- A raw seed helper writes `window.localStorage.setItem(usage_records_storage_key, JSON.stringify(value))` and a raw read helper returns `window.localStorage.getItem(usage_records_storage_key)`, so a case can assert on the stored string as it lies.

Cases:

- Nothing stored: `read_usage_records()` is deeply equal to the empty list, and the handler was not called.
- A round trip: `append_usage_record(record)` then `read_usage_records()` is deeply equal to `[record]`, with `usage` deeply equal to what was passed.
- The first append creates the entry: with nothing stored, after one append the raw entry parses to an array of length one whose single element is deeply equal to the record.
- Two appends keep their order: the second `read_usage_records()` gives the two records in the order they were appended.
- `clear_usage_records()` empties the store: after two appends, the raw entry is `null` and `read_usage_records()` is deeply equal to the empty list.
- `conversation_id` is present exactly when it was written: append one record carrying `conversation_id: "c1"` and one without, then raw-read and assert that `Object.keys` of the second stored record, sorted, equals `["message_id", "model", "purpose", "recorded_at", "round", "usage"]` and that the first carries `conversation_id` equal to `"c1"`. This pins the conditional spread.
- The stored key order survives a rewrite: append a record carrying `conversation_id`, then append a second record, then raw-read and assert that `Object.keys` of the first stored record, unsorted, equals `["recorded_at", "purpose", "conversation_id", "round", "model", "message_id", "usage"]`. This pins that a record the second append re-read is rewritten in the order `validate_usage_record` reconstructs it, which is the interface's declaration order. The record the same append pushed is serialised as the caller built it and is not reordered, so the case asserts on the first stored record and not on the second.
- M3, the case the finding names: seed the raw entry with the string `"{"`, call `append_usage_record(usage_record())`, assert it throws an instance of `Storage_failure`, that the handler was called exactly once, and that the raw entry is still exactly `"{"` — the ledger was not replaced by a one-record list.
- An unparseable ledger raises on the read: with the same seed, `read_usage_records()` throws a `Storage_failure` whose message contains `thinking_machines.usage_records`, the handler was called exactly once, and the raw entry is unchanged.
- A ledger that is not an array raises: seed `{ "a": 1 }`, and `read_usage_records()` throws a `Storage_failure` whose message contains `field "record"`, the handler was called exactly once, and the raw entry is unchanged.
- Corruption, one case each, seeded as a one-record ledger, each asserting that `read_usage_records()` throws a `Storage_failure` whose message contains the named field path, that the handler was called exactly once, and that the raw entry is unchanged: `recorded_at` deleted names `field "[0].recorded_at"`; `recorded_at` as the empty string names `field "[0].recorded_at"`; `purpose` as the empty string names `field "[0].purpose"`; `purpose` as a number names `field "[0].purpose"`; `round` as a string names `field "[0].round"`; `round` deleted names `field "[0].round"`; `model` deleted names `field "[0].model"`; `message_id` as the empty string names `field "[0].message_id"`; `usage` deleted names `field "[0].usage"`; `usage` as an array names `field "[0].usage"`; `usage` as a number names `field "[0].usage"`; `conversation_id` as the empty string names `field "[0].conversation_id"`; `conversation_id` as a number names `field "[0].conversation_id"`.
- The index in the field path is the record's position: seed a two-record ledger whose second record has no `model`, and the message names `field "[1].model"`.
- The write validates too, on the create path: with nothing stored, `append_usage_record` given a record whose `model` is the empty string throws a `Storage_failure` naming `field "[0].model"`, the handler was called exactly once, and the raw entry is `null` — the seam validates before it writes, so nothing was planted.
- The write validates too, on the existing-entry path: with one good record stored, `append_usage_record` given a record whose `message_id` is the empty string throws a `Storage_failure` naming `field "[1].message_id"`, the handler was called exactly once, and the stored ledger still holds exactly the one good record.
- The legitimate values pass: a record with `round` equal to zero round-trips; a record with `usage` equal to the empty object round-trips, because the field is checked as a container and no deeper; a record with `usage` carrying fields the validator never names round-trips with those fields intact.

#### `tests/backup/archive_validation.test.ts` — new

Pure: `assert_archived_state_valid` opens no database and touches no storage, so the file imports no `fake-indexeddb` and needs no database reset.

The harness:

- `beforeEach` registers a counting halt handler; `afterEach` clears it. Every case asserts that the handler was not called — that is this step's central claim, that a refused archive never halts.
- `assert_archived_state_valid` and `Archive_validation_error` are imported from `@src/backup/archive_validation`; `Storage_failure`, `register_storage_failure_handler`, and `clear_storage_failure_handler` from `@src/storage/seam/storage_failure`; the seven store name constants from `@src/storage/indexed_db`; `users_storage_key` from `@src/storage/user_store`; `session_state_key_prefix` from `@src/storage/session_state_store`; `usage_records_storage_key` from `@src/storage/usage_records_store`; `Persisted_state` as a type from `@src/backup/backup_archive`.
- A `valid_state()` helper returns a `Persisted_state` whose `object_stores` holds all seven stores, each with one complete record, and whose `local_storage` holds the three JSON entries as JSON strings plus two string entries. The seeding shapes are:
  - `conversations`: `{ conversation_id, user_id, intent_id, created_at, conversation_opening: {}, turns: [{ turn_id, intent_id, user_prompt, turn_status: "complete", created_at }] }`.
  - `conversation_categories`: `{ category_id, user_id, name, created_at }`.
  - `notebooks`: `{ user_id, pages: { "The sea": "text" } }`.
  - `person_information`: `{ user_id, content }`.
  - `meetings`: `{ user_id, meeting_kind: "meet_otis", wrapped: false, created_at, turns: [] }`.
  - `custom_styles`: `{ style_id, user_id, world_id, display_name, created_at, image_blob: new Blob(["x"], { type: "image/avif" }), settings: {} }` — a real `Blob`, which is what `rehydrate_blobs` hands the check.
  - `tool_results`: `{ turn_id, tool_use_id, tool_name, result: { outcome: "ok", record: {} } }`.
  - `local_storage`: `users_storage_key` holding a one-user roster as a JSON string with every field `validate_stored_user` requires; `usage_records_storage_key` holding a one-record ledger as a JSON string; `` `${session_state_key_prefix}u1` `` holding `{"turn_draft":"hello"}`; `"thinking_machines.current_user_id"` holding `"u1"`; `"thinking_machines.otis_model"` holding `"claude-sonnet-5"`.

Cases:

- A valid state passes: `assert_archived_state_valid(valid_state())` does not throw, and the handler was not called.
- An empty state passes: every store holding the empty list and `local_storage` holding nothing does not throw.
- One case per object store, each damaging that store's only record and asserting that the call throws an `Archive_validation_error`, that the error is not an instance of `Storage_failure`, that the message contains the store name with the record's index and the named field path, and that the handler was not called: `conversations` with its first turn missing `turn_id` names `conversations[0]` and `field "turns[0].turn_id"`; `conversation_categories` with `name` as the empty string names `field "name"`; `notebooks` with `pages` as an array names `field "pages"`; `person_information` with `content` as a number names `field "content"`; `meetings` with `meeting_kind` as `"meet_someone"` names `field "meeting_kind"`; `custom_styles` with `image_blob` as the string `"blob"` names `field "image_blob"`; `tool_results` with `result` deleted names `field "result"`.
- The index names the record's position: with two conversations of which the second is damaged, the message contains `conversations[1]` and not `conversations[0]`.
- A store with no validator is refused: a state whose `object_stores` carries the extra key `"experiments"` holding the empty list throws an `Archive_validation_error` whose message names that store, and the handler was not called.
- The three JSON entries are validated, one case each, asserting an `Archive_validation_error` whose message contains the key and the field path and that the handler was not called: `users_storage_key` holding a roster whose first user has no `user_id` names that key and `field "[0].user_id"`; `usage_records_storage_key` holding a ledger whose first record has `round` as a string names that key and `field "[0].round"`; `` `${session_state_key_prefix}u1` `` holding `{"turn_draft":7}` names that key and `field "turn_draft"`.
- The session-state match is by prefix and not by exact key: an entry named exactly `session_state_key_prefix`, with no user id after it, holding `{"turn_draft":7}` is refused and the message names that key; and a state holding two valid session-state entries for two different user ids passes.
- A `JSON.parse` failure of an archived JSON entry is refused: `users_storage_key` holding `"{"` throws an `Archive_validation_error` whose message names that key, the handler was not called, and the message does not contain `field`, because no validator ran.
- The string entries are not validated: a state whose `"thinking_machines.current_user_id"` holds `"{"`, whose `"thinking_machines.otis_model"` holds `"nonsense"`, and whose `"thinking_machines.cache_enabled"` holds `"maybe"` passes, and the handler was not called.
- An unknown prefixed entry is not validated: a state whose `"thinking_machines.something_added_later"` holds `"{"` passes.
- The ledger is validated as a whole: a state whose `usage_records_storage_key` holds `"{}"` — valid JSON that is not an array — is refused with a message naming that key and `field "record"`.

#### `tests/backup/restore_backup.test.ts` — new

`import "fake-indexeddb/auto";` is the file's first line, because `restore_from_backup_file` reaches the real database through `read_live_object_store_names` and `replace_all_object_stores`. It is never added to a global setup.

The harness:

- `reset_database` deletes `thinking_machines` through `indexedDB.deleteDatabase`, resolving on `onsuccess` and on `onblocked`, and runs in `beforeEach` before every case, on the pattern of `tests/storage/conversation_store.test.ts`. `window.localStorage.clear()` runs in the same `beforeEach`.
- A counting halt handler is registered in `beforeEach` and cleared in `afterEach`. Every case asserts its call count; every case in this file expects zero.
- A raw put helper and a raw get-all helper open the database through `open_thinking_machines_database` from `@src/storage/indexed_db` and run one `readwrite` or `readonly` transaction, resolving on the transaction's `oncomplete` and closing the database, so a case can seed the live database and compare it afterwards.
- A `backup_file` helper builds the archive and wraps it: `new File([await build_backup_archive(state, new Date("2026-01-01T00:00:00.000Z"))], "OTIS_backup.zip")`, with `build_backup_archive` imported from `@src/backup/backup_archive` — the pattern `tests/backup/backup_archive.test.ts` uses, with `zipSync` and `unzipSync` from `fflate` available there if a case needs to look inside.
- A `valid_state()` helper builds the same `Persisted_state` shape as the archive-validation file, and its `object_stores` names exactly the seven stores `open_thinking_machines_database` creates, so `assert_store_sets_match` passes.
- `confirm_overwrite` is a `vi.fn()` per case, returning true or false, so a case can assert it was never called.
- Imported: `restore_from_backup_file` from `@src/backup/restore_backup`, `Archive_validation_error` from `@src/backup/archive_validation`, `Backup_archive_error` from `@src/backup/backup_archive`, `Persistence_schema_error` from `@src/backup/persistence_sweep`, `read_usage_records` and `usage_records_storage_key` from `@src/storage/usage_records_store`, `users_storage_key` from `@src/storage/user_store`, and `Storage_failure` with the two handler functions from `@src/storage/seam/storage_failure`.

Cases:

- A valid archive restores: seed the live database with one conversation for `"u9"` and localStorage with one entry of its own, then `restore_from_backup_file(await backup_file(valid_state()), confirm)` resolves to `"restored"`, `confirm` was called exactly once with the archive's creation time, a raw get-all of `conversations` holds exactly the archive's conversation and not the seeded one, `window.localStorage.getItem(users_storage_key)` equals the archive's entry, and the handler was not called.
- A cancelled restore changes nothing: with `confirm` returning false, the call resolves to `"cancelled"`, a raw get-all of `conversations` is deeply equal to the seed, `window.localStorage.getItem(users_storage_key)` is `null`, and the handler was not called.
- A damaged archived record is refused before the confirmation — the central case of this step: build the archive from a state whose `conversations[0]` has a turn missing `turn_id`, seed the live database with one conversation of its own and localStorage with one entry, and assert that the call rejects with an instance of `Archive_validation_error`, that the error is not an instance of `Storage_failure`, that the message contains `conversations[0]` and `field "turns[0].turn_id"`, that `confirm` was never called, that a raw get-all of every one of the seven stores is deeply equal to the seed, that localStorage is unchanged, and that the handler was not called.
- A damaged archived JSON entry is refused the same way: the archive's `users_storage_key` entry holds a roster whose first user has no `username`; the rejection is an `Archive_validation_error` naming that key and `field "[0].username"`, `confirm` was never called, nothing was written, and the handler was not called.
- A `JSON.parse` failure of an archived entry is refused the same way: the archive's `usage_records_storage_key` entry holds `"{"`; the rejection names that key, `confirm` was never called, and nothing was written.
- The store-set check still runs first: build the archive from a state whose `object_stores` lacks `tool_results`, and assert that the call rejects with an instance of `Persistence_schema_error` and not with an `Archive_validation_error`, and that `confirm` was never called. This pins the order of the two checks.
- An unreadable file is still refused as before: `new File([new Uint8Array([1, 2, 3])], "not_a_backup.zip")` rejects with a `Backup_archive_error` whose `failure` is `"unreadable"`, and `confirm` was never called.
- A custom style with its `Blob` passes the check: an archive whose `custom_styles` holds one record with a real `Blob` restores, the outcome is `"restored"`, and the handler was not called. Only the validation is asserted here; what `fake-indexeddb` stores of the `Blob` afterwards is not, for the reason Step 5 recorded.
- The string entries survive a restore unvalidated: an archive whose `"thinking_machines.otis_model"` holds `"nonsense"` restores, and afterwards `window.localStorage.getItem("thinking_machines.otis_model")` equals `"nonsense"`.
- The restored ledger is the one the store reads: an archive carrying a two-record `usage_records_storage_key` entry restores, and `read_usage_records()` afterwards is deeply equal to those two records, with the handler not called. This is the cheapest end-to-end proof that what the restore validated is what the store reads back.

#### `tests/storage/seam_boundary.test.ts` — three edits, no others

- Delete the allowlist entry `"src/storage/usage_records_store.ts"`.
- Delete the comment line `// Removed by Step 6.` that grouped it, since the group is now empty.
- Update the header comment above the array, which states the number of entries in words, from "Ten files" to "Nine files". If the number of entries left after the deletion is not nine, the test agent reports the discrepancy to the session model instead of guessing a word.

The entry may not be left in place: the test's third assertion fails when an allowlist entry no longer matches any forbidden pattern, and after this step `src/storage/usage_records_store.ts` matches none. That is the ratchet, and it is what makes the allowlist shrink-only. `src/storage/indexed_db.ts` stays on the list as the schema module, and `src/backup/`, `src/diagnostics/`, and `src/dev/` stay as the permanently raw folders. The new module `src/backup/archive_validation.ts` needs no entry, because it names no forbidden identifier and carries no `as Stored_` cast.

#### Behaviours to keep green without changing their files

- `tests/backup/restore_backup_control.test.ts` mocks `@src/backup/restore_backup` wholesale with `vi.mock` and asserts the three rendering branches of `describe_restore_failure`. `src/backup/restore_backup_control.ts` does not change, and the new `Archive_validation_error` renders through the branch that file already covers — any other failure, with its detail. The wholesale mock means the new import inside `restore_backup.ts` never loads there. No edit; run as a confirmation.
- `tests/backup/backup_archive.test.ts` covers a module this step does not change, and the two new test files build their archives with `build_backup_archive` from it. No edit; run as a confirmation.
- `tests/backup/persistence_sweep.test.ts` covers a module this step does not change. No edit; run as a confirmation.
- `tests/anthropic/usage_analysis.test.ts` imports `Usage_record` as a type only, and the interface keeps its shape. No edit; run as a confirmation.
- `tests/storage/user_store.test.ts` and `tests/storage/session_state_store.test.ts` cover the two modules that gain one `export` keyword each. No behaviour changes and no export is removed. No edit; run as confirmations.
- No test file imports `src/anthropic/record_model_usage.ts` by that name, and that module does not change.

### Verification

Run these as separate invocations, never chained and never in parallel.

- `npx tsc`
- `npx vitest run tests/storage/usage_records_store.test.ts`
- `npx vitest run tests/backup/archive_validation.test.ts`
- `npx vitest run tests/backup/restore_backup.test.ts`
- `npx vitest run tests/storage/seam_boundary.test.ts`
- `npx vitest run tests/backup/restore_backup_control.test.ts`
- `npx vitest run tests/backup/backup_archive.test.ts`
- `npx vitest run tests/backup/persistence_sweep.test.ts`
- `npx vitest run tests/anthropic/usage_analysis.test.ts`
- `npx vitest run tests/storage/user_store.test.ts`
- `npx vitest run tests/storage/session_state_store.test.ts`

Never `npm test`. The gate is `tsc` clean plus the four edited or new test files green and the seven confirmation files green.

If `tsc` reports `Fatal process out of memory`, or many tests crash at once with no assertion behind them: stop and report. Do not retry.

### The catch sites

Confirmed against the code. `report_storage_failure` in `src/storage/seam/storage_failure.ts` calls the registered halt handler before it throws, so wherever a `Storage_failure` is caught the notice has already replaced the application root and any status text the catch writes lands in a replaced root. None of the five sites is changed, and no catch is added anywhere.

None of the five catch sites can see a `Storage_failure` from the usage store, because a closer catch swallows it first. `record_model_usage` in `src/anthropic/record_model_usage.ts` wraps the whole body — the record construction, `append_usage_record`, and the console line — in one `try` whose `catch` writes `console.warn` and returns. Its three call sites are `call_model` in `src/anthropic/call_model.ts` with the purpose `"call_model"`, `request_otis_reply` in `src/anthropic/anthropic_client_seam.ts` with the purpose `"single_shot"`, and `create_and_log_message` inside `run_otis_tool_turn` in the same file with the purpose `"tool_turn"`. `record_model_usage` returns normally in every case, so nothing propagates out of any of them, and the five sites never see it. Two of those three call sites sit inside a `try` whose `catch` classifies a request failure — `call_model` and `request_otis_reply` — so even without the guard a `Storage_failure` there would be turned into a connection failure and reported to the person as a network problem; the guard is what keeps that from happening, which is the second reason the master plan keeps the module as it is.

What the person sees when the ledger is unreadable and a response arrives: the seam reports the failure, the handler in `src/storage_failure_halt.ts` renders `render_storage_failure_notice` on the application root with the mid-session wording, the seam throws, `record_model_usage`'s catch writes one `console.warn` line and returns, and the turn continues underneath a root that has been replaced. Nothing is written to the ledger — `mutate_JSON_entry` validates before it calls `setItem`, so the failed path reaches no write. The turn's own storage writes go through the seam too and succeed, so the reply is persisted and comes back after the person reloads. This is recorded again under Risks, because the guard is a sixth site that can see a `Storage_failure` and the master plan's constraint names only five.

The restore path has one catch of its own and it is not changed. `run_restore` inside `build_restore_backup_control` in `src/backup/restore_backup_control.ts` awaits `restore_from_backup_file` in a `try` whose `catch` writes `describe_restore_failure(error, text)` into the status line and whose `finally` re-enables the button. That catch now also receives `Archive_validation_error`, which falls through the `Backup_archive_error` and `Persistence_schema_error` branches into `text.backup_restore.restore_failed(error.message)`, so the status line reads the catalog's framing around the English sentence naming the store or the key and the field. It cannot receive a `Storage_failure`: `parse_backup_archive`, `assert_store_sets_match`, `assert_archived_state_valid`, `read_live_object_store_names`, `replace_all_object_stores`, and `replace_backed_up_local_storage` are all `src/backup/` code working on raw storage and on in-memory values, and the store validators are called as plain functions. So this catch does not become a site that swallows a halt.

Paths that reach this step's store with no catch at all are named so the reviewer does not look for one. Neither is changed.

- `src/dev/usage_report_console_helper.ts` calls `read_usage_records` from `usage_report` and from `usage_export`, and `clear_usage_records` from `usage_reset`, each registered on the Otis console and invoked by hand. An unreadable ledger now halts the application through the handler and then rejects at the console. `src/dev/` is permanently allowlisted and the helper is not changed.
- `src/anthropic/usage_analysis.ts` reads no storage; it takes the records it is given.

### Risks and open points

- `record_model_usage` is a sixth catch site that can see a `Storage_failure`, against the letter of the constraint "Never catch a `Storage_failure` to continue. The only catch sites that may see one are the five listed under 'The halt'". The master plan settles it in the opposite direction in the same document — "`src/anthropic/record_model_usage.ts` keeps its end-to-end guard, so a recording failure stays quiet there while the ledger is never overwritten" — so this plan does not change the module. The consequence is that the application is replaced by the notice while the turn in flight keeps running underneath it, and the only trace in the console is one `console.warn` line. The reviewer should confirm the master plan's wording is what is wanted; the alternative, letting the failure propagate, would turn an unreadable usage ledger into a classified request failure at two of the three call sites, which is worse.
- Every `append_usage_record` now validates the whole ledger, twice: once on the parse and once before the write. The ledger is unbounded by design and one record is appended per model response, so the cost grows linearly with the install's lifetime and is paid on every response. Today the same path parses and re-serialises the whole ledger but validates nothing. Nothing in the application waits on it — the call is synchronous inside `record_model_usage`, between the response arriving and the reply being interpreted — but it is a new cost on the hottest path this store has. The reviewer should weigh it; the honest alternative is a bounded ledger, which would change the storage shape and is forbidden.
- Strictness on `recorded_at`, `purpose`, `model`, and `message_id` widens the halt surface. Each is checked with `expect_non_empty_string`, so an empty one halts the application on the next model response. No writer can produce one: all four come from `record_model_usage`, from `new Date().toISOString()`, from a literal, from `message.model`, and from `message.id`. The only ways in are a hand-edited entry and a restored archive, and the restore now refuses such an archive before it overwrites anything. The alternative, `expect_string` for all four, would let a record into the ledger that `find_model_price` cannot price and `build_usage_report` groups under the empty string.
- An entry holding the empty string now halts where it used to read as the empty list. `read_usage_records` previously treated any falsy raw value as absent through `if (!raw) return []`; `read_JSON_entry` treats only a missing key as absent and hands `""` to `JSON.parse`, which throws and reports. That is the halt rule applied — an entry that exists and cannot be parsed is unreadable — but it is a behaviour change on a value no writer produces.
- The archive check lives in a new module rather than in `src/backup/restore_backup.ts`, which the master plan's step sentence names. Decision 1 states the reasons. The cost is one more file under `src/backup/` and one more import edge from `src/backup/` into `src/storage/`, which already exists through `persistence_sweep.ts`. The reviewer should confirm the deviation.
- `users_storage_key` and `session_state_key_prefix` become part of two store modules' public surface for the sake of one consumer in `src/backup/`. The alternative is repeating the two literals in `src/backup/archive_validation.ts`, which would be a second source of truth for a persisted key with nothing to catch a drift. A third alternative, exporting a matcher function from each store module instead of the constant, would put archive knowledge into the store modules and was not taken.
- An archived localStorage entry that matches none of the three JSON keys is not validated and not refused, by decision 6. The consequence is that a JSON entry added by a later build and archived by it restores unchecked until someone adds it to the entry table, where the equivalent gap for an object store is refused by decision 7. The asymmetry is deliberate — the object stores are enumerated by the schema and the localStorage keys are not — but it is a gap and it is named here rather than hidden.
- The whole archive is validated in memory between the file being picked and the confirmation dialog appearing. A large install means a visible pause there, during which the status line already reads `text.backup_restore.restoring`, set by `run_restore` before the call. The pause is covered by that line, so nothing new is needed; it is named because the dialog now appears later than it did.
- A store in the archive with no validator is refused with a message that reads like a defect report rather than a user problem, because that is what it is. It cannot be reached through `restore_from_backup_file`, which matches the store sets first, so the only way to see it is to call `assert_archived_state_valid` directly. It is kept because the alternative — skipping an unvalidated store — is exactly the silent-substitute shape this whole work removes.
- Every archived record is validated but nothing validates that the archive's records and the archive's localStorage entries agree with each other: a restored roster naming no user while the conversations name three is accepted, because each part passes its own validator. Cross-entry consistency is not the halt rule's subject and no validator in the code expresses it; it is named so the reviewer does not read the refusal as stronger than it is.
- The restore's validation of `custom_styles` depends on `rehydrate_blobs` in `src/backup/backup_archive.ts` producing a real `Blob`, which `expect_blob` checks with `instanceof`. In jsdom that holds, and `tests/backup/backup_archive.test.ts` already exercises the round trip through `build_backup_archive` and `parse_backup_archive`. This is a different question from the one Step 5 recorded: that limitation was `fake-indexeddb`'s structured clone, not `Blob` itself, so the restore tests can assert what the store tests could not.
- After this step no store module is left off the seam, and the boundary allowlist holds only the three permanently raw folders and the schema module. `src/backup/` keeps its raw storage access by design, so the one place that still writes records into the object stores without a validator is `replace_all_object_stores` — which is exactly why the check this step adds runs before it, and why it is the last unguarded write path in the application.
