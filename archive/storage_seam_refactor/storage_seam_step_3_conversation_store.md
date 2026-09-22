# Storage seam, Step 3 — the conversation store

Step 3 moves `src/storage/conversation_store.ts` onto the seam built in Step 1: the module gains constructing validators for `Stored_conversation`, `Stored_turn`, and `Stored_reply_status` beside their declarations, every read runs through the seam's single-request operations, every single-record mutation runs through the seam's `mutate_record`, and `sort_conversation`, `move_conversations`, and `delete_conversation` run on the seam's transaction handle. The module loses every raw storage import except the store-name and index-name constants, and names no `IDB*` type afterwards. The step closes H2 and H3 by replacing the silent skips with two logical-absence errors: `append_turn_to_conversation` on a conversation that is gone lets `handle_send` in `src/pages/prompt_box.ts` keep the typed text and the persisted draft, and `record_send_attempt`, `store_reply_awaiting_reveal`, and `store_resolved_failure` on a turn that is gone raise instead of resolving as if the write had landed. It closes two of the four cross-user read paths: `read_conversations_for_user` and `count_conversations_for_user` receive their key validated and wrapped in `IDBKeyRange.only` inside the seam. `delete_tool_results_of_turns` takes the handle, and `src/storage/user_database_deletion.ts` gains a private copy of today's raw version until Step 5 moves it. The boundary test's allowlist loses this module.

Register: plain, precise engineering English. No line numbers anywhere in this plan; refer to files, functions, sections, and concepts by name.

## Decisions already made

### From `Tasks/storage_seam.md` — binding, not open to this plan or its reviewer

The step section, copied from the master plan:

> ### Step 3 — The conversation store
> The hardest consumer and the only store holding findings reachable with intact data. The Step 3 plan is written against the handle designed in Step 1; if the handle cannot express this store, the handle is wrong and Step 1 is revisited before Step 3 proceeds.
> - Validators for `Stored_conversation` and `Stored_turn`, shallow, with `conversation_opening` and `messages` validated by container only.
> - Reads through the single-request operations. `read_conversations_for_user` and `count_conversations_for_user` receive their key validated and wrapped by the seam.
> - `mutate_conversation` becomes the seam's mutate. Every exported mutation on this store that reports `absent`, and every mutation whose change callback does not find its turn, raises an error naming the conversation and the turn. This error is a logical absence, not a `Storage_failure`, and it does not halt: the existing catch in `src/pages/conversation_page.ts` renders it as a failed turn.
> - H2: `handle_send` in `src/pages/prompt_box.ts` keeps the text area and the persisted draft when `append_turn_to_conversation` raises for an absent conversation, re-enables the send control, and writes one English line into its status line stating that the conversation no longer exists in storage and the text was kept. The draft is per user, so it survives into the next conversation.
> - H3: `execute_pending_turn` in `src/otis/conversation_turn.ts` lets the raise from `record_send_attempt`, `store_reply_awaiting_reveal`, and `store_resolved_failure` propagate to the conversation page's catch. The turn shows as failed with the error's detail. The reply is lost and the message says so.
> - `sort_conversation`, `move_conversations`, and `delete_conversation` are expressed on the handle: mutate continuations in sequence, then `delete_categories_left_empty` with count-by-index continuations and deletes, then the tool-result deletes by index keys. The emptied-category rule stays in this module as domain logic. `delete_tool_results_of_turns` takes the handle instead of the raw transaction; `src/storage/user_database_deletion.ts` keeps calling it and is adapted only as far as that signature requires, until Step 5 moves it.
> - The allowlist loses this module.
> Closes H2, H3, and two of the four cross-user read paths. Gate: `tsc` clean; the touched test files green.

The decisions from the master plan that this step rests on:

- The halt rule. A read that fails raises and names what could not be read. Nothing is written or deleted on that path. No migration, no repair, no fallback value.
- Absent is a value, unreadable is an error. A missing record reads as `null`, a missing collection as the empty list. A record that fails its validator, or a key that cannot be used, raises. No three-state result type.
- One unreadable record fails the whole read. `read_conversations_for_user` returns every conversation validated, or raises. A partial result is forbidden.
- The halt is application-wide, mid-session as at boot. The seam reports to the handler registered at boot and then throws. A caller that catches the error cannot undo the halt.
- Validators are hand-written, shallow, and constructing. Each `Stored_*` type gets one validator beside its declaration, in its store module, built field by field from the blocks in `src/storage/seam/record_validation.ts`, so a field added to the interface fails `tsc` inside the validator. Own nested types validate recursively — each turn inside a conversation. SDK types validate by container only: `conversation_opening` is an object, `messages` is an array, nothing deeper.
- Validation runs on every read and on every write, inside the seam, with the same function.
- Keys are validated and never passed bare. An index query is always wrapped in `IDBKeyRange.only`, inside the seam.
- Single-request operations are promise-based, each in its own transaction. Multi-step operations run in one transaction on the typed handle whose operations take continuations and never return promises.
- A write that may skip reports its outcome: `written`, `created`, `absent`, `unchanged`.
- Never catch a `Storage_failure` to continue. The only catch sites that may see one are the five listed under "The halt" in the master plan, and they are not changed.
- Error text is English and never translated. No catalog work.
- The storage shape is frozen. No store, index, key path, key, or persisted field changes. The database version stays at one.
- The boundary is strict and checked by `tests/storage/seam_boundary.test.ts`, whose allowlist shrinks by every step and never grows.
- The test harness is `fake-indexeddb`, imported as `fake-indexeddb/auto` at the top of each test file that needs a database and never through a global setup.
- Step 7 owns every change under `documentation/`. `Status.md` and `documentation/roadmap_and_milestones.md` are the session model's, never an agent's.

The session model settled two further points for this step, and they are binding here in the same way:

- `delete_tool_results_of_turns` takes the seam's `Storage_transaction_handle` and lives on in `src/storage/conversation_store.ts`. `src/storage/user_database_deletion.ts` cannot hand it a handle, because that module stays on the raw multi-store transaction until Step 5. It therefore gains a private copy of today's raw version of the function and stops importing anything from the conversation store except the `Stored_conversation` type. The copy is deleted in Step 5 with the rest of that module's raw code. The duplication is deliberate and temporary.
- The pipeline for this step is split. A Sonnet implementer changes the source only and never opens `tests/`; its gate is `tsc` clean. A Sonnet test agent afterwards writes and updates the tests from the Tests section below and from the new code. The Tests section is therefore the test agent's whole specification.

### Chosen by this plan — open to the reviewer

Each of these is mine, not the master plan's.

1. The validators are named `validate_stored_conversation`, `validate_stored_turn`, and `validate_stored_reply_status`, following the convention Step 2 set: `validate_` plus the validated type name lower-cased. All three are exported, because Step 6 imports every store's validator into `src/backup/restore_backup.ts` and because the conversation validator is the one the tests drive the store through.
2. `turn_status` is validated as one of its three literals, not as a plain string. Reason: `Stored_turn["turn_status"]` is a union of three string literals, so `expect_string` returns a `string` that is not assignable to it and a constructing validator would need a cast; and the whole turn lifecycle is driven by this field — `complete_turns_of`, `latest_turn_with_status`, and `initial_waiting_state` in `src/pages/conversation_page.ts` all select on it, so a drifted value would make a turn silently invisible rather than raise.
3. `resolved_status` is validated by construction, arm by arm, not by container. Reason: it is the store's own type, not an SDK type, so the master plan's "SDK types validate by container only" does not cover it; and a container-only check cannot produce a `Stored_reply_status` without a cast, while the boundary test forbids `as Stored_` in this module from this step on. The arms are constructed in a `switch` on the discriminant, so a new arm added to `Stored_reply_status` fails `tsc` inside the validator, which is the property the constructing style exists for.
4. `expect_one_of` is added as a new block to `src/storage/seam/record_validation.ts` rather than written inline in the validator with `Record_validation_error`. Reason: the step needs the literal check twice — `turn_status` and the `resolved_status` discriminant — and Step 4's `Stored_user` declares further literal fields; the Step 1 plan foresaw adding a block when a step shows the need. `src/storage/seam/record_validation.ts` is therefore a changed file in this step and gains test cases.
5. Two logical-absence error classes, `Conversation_absent_error` and `Turn_absent_error`, rather than one class with a `kind`. Reason: `handle_send` in `src/pages/prompt_box.ts` must recognise "the conversation is gone" and nothing else, and `instanceof Conversation_absent_error` states that at the catch site; a single class would make the catch depend on the invisible rule that `append_turn_to_conversation` can only produce one of the two kinds. Both carry the ids they name as readonly fields and both carry the exported function's own name as `operation`, so the failed-turn detail line in `src/pages/conversation_page.ts` says which write did not land.
6. `mark_turn_revealed` raises `Turn_absent_error` when the turn is not in the conversation, and resolves without error when the turn is present in a status other than `ready_to_reveal`, reporting `unchanged` from the change callback. Reason: the master plan's rule is about a change callback that does not find its turn, and a turn in another status is found; reaching this call twice — a double click, or a second tab that already revealed the turn — is a legitimate race over intact data, not damaged data. `handle_reveal` in `src/pages/conversation_page.ts` awaits it inside a `try`/`finally` with no `catch`, from a listener that discards the promise with `void`, so a raise there would be an unhandled rejection with no rendering path. See Risks.
7. `delete_conversation` resolves without error when the record is absent, and writes nothing. Reason: the master plan's raise rule is worded for a mutation that reports the `absent` outcome, and this operation is a get followed by deletes on the handle, never a mutate; the seam's own `delete_record` treats a missing key as a value rather than an error; the end state the caller asked for already holds and nothing downstream is computed from the skip; and the one caller, the delete handler built in `build_shelf_row` in `src/pages/home_page.ts`, awaits it inside an `async` click listener with no `catch`, so a rejection would become an unhandled rejection and would skip `context.on_conversation_deleted()`, leaving the stale row on screen — the opposite of what the person asked for.
8. `update_conversation_intent`, `append_turn_to_conversation`, `store_reply_awaiting_reveal`, `store_resolved_failure`, `record_send_attempt`, `mark_turn_revealed`, `sort_conversation`, and `move_conversations` all raise `Conversation_absent_error` when the conversation record is absent. Reason: each of them reports the seam's `absent` outcome, which is exactly the rule the master plan states.
9. `category_id` is validated with `expect_optional_non_empty_string`, the other three sort fields with `expect_optional_string`. Reason: `category_id` is the `by_category` index key and is handed to `delete_record` on the `conversation_categories` store, so an empty string is an unusable key; `summary` may be empty by design (`documentation/experience/conversation_history.md`, Data model), and `title` and `sorted_at` are never keys.
10. `move_conversations` chains its mutates one after the other, each issued from the previous one's outcome continuation, rather than issuing them all at once. Reason: the emptied-category counts must be issued after the last conversation's put, so the counts see the new state; the chain is what puts them there, and it is what the current `mutate_conversations_in_transaction` in `src/storage/conversation_store.ts` already does.
11. The existing test file `tests/storage/conversation_store.test.ts` is extended rather than joined by a database sibling. Reason: `tests/` mirrors `src/` one file per module, as `documentation/platform/technology.md` states and as `tests/storage/` already does; two files for one module would leave a reader guessing which holds which case. `fake-indexeddb/auto` becomes the file's first line; neither `compare_by_created_at` nor `build_pending_turn_record` reads `indexedDB`, so the existing pure cases are unaffected.
12. The private copy of the raw tool-result deletion in `src/storage/user_database_deletion.ts` is named `delete_tool_results_of_turns_in_transaction`. Reason: full English words, and the `_in_transaction` suffix is the convention the module being emptied already used for `mutate_conversations_in_transaction`, so the name says which mechanism it belongs to and reads as the temporary copy it is.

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

- `src/storage/seam/record_validation.ts` — the new block `expect_one_of`.
- `src/storage/conversation_store.ts` — the three validators, the two error classes, every read and mutation through the seam, the three handle transactions, the new signature of `delete_tool_results_of_turns`, the import list.
- `src/storage/user_database_deletion.ts` — the private copy of the raw tool-result deletion; the import from the conversation store narrows to the `Stored_conversation` type.
- `src/pages/prompt_box.ts` — H2 in `handle_send`.
- `tests/storage/conversation_store.test.ts` — the harness, the database cases.
- `tests/storage/seam/record_validation.test.ts` — the cases for `expect_one_of`.
- `tests/pages/prompt_box.test.ts` — the cases for H2.
- `tests/storage/seam_boundary.test.ts` — one allowlist entry and its comment line removed, the header count updated.

Deliberately not changed:

- The storage shape: no store, no index, no key path, no key, no persisted field. The `conversations` store stays keyed by `conversation_id` with the `by_created_at`, `by_user`, and `by_category` indexes; `tool_results` stays keyed `[turn_id, tool_use_id]` with the `by_turn_id` index. The database version constant in `src/storage/indexed_db.ts` stays at one.
- `src/storage/indexed_db.ts` — untouched. It keeps the schema, `open_thinking_machines_database`, `run_write_transaction`, `run_multi_store_write_transaction`, and `await_request`. The last three go in Step 5, once no store imports them; `src/storage/user_database_deletion.ts`, `src/storage/conversation_category_store.ts`, and `src/storage/tool_result_store.ts` still import them after this step.
- `src/storage/seam/database_seam.ts` and `src/storage/seam/storage_failure.ts` — untouched. This step uses `read_record`, `read_records_by_index_key`, `count_records_by_index_key`, `put_record`, `mutate_record`, `run_storage_transaction`, and the handle as they stand. The handle expressed every operation this store needs; see Risks.
- Every other store module: `conversation_category_store.ts`, `custom_style_store.ts`, `meeting_store.ts`, `notebook_store.ts`, `person_information_store.ts`, `session_state_store.ts`, `technical_config_storage.ts`, `tool_result_store.ts`, `usage_records_store.ts`, `user_deletion.ts`, `user_store.ts`. No validator is written for any of them here. `conversation_category_store.ts` imports `compare_by_created_at` from the conversation store, which is a pure comparator and is not touched, so that module needs no change and stays on the allowlist under the Step 5 group.
- `src/storage/session_state_store.ts` and the active-conversation pointer. `read_active_conversation` keeps reading the pointer through `read_active_conversation_pointer`, which is Step 4's, and keeps calling the moved `read_conversation_by_id`. Nothing about the pointer changes here.
- `src/otis/conversation_turn.ts` — unchanged. H3 is closed by the store raising; `execute_pending_turn_unguarded` already awaits `record_send_attempt`, `store_resolved_failure`, and `store_reply_awaiting_reveal` without a `try`, and `execute_pending_turn` wraps the call in a `try`/`finally` whose `finally` only runs `end_unload_guard`, so the rejection propagates untouched to the callers' catches. See "The catch sites".
- `src/pages/conversation_page.ts` — unchanged. `resume_unfinished_turn` already renders a caught error as a failed turn with its message, `mark_turn_revealed` keeps its exported name and signature, and no catch is added to `handle_reveal`.
- `src/pages/home_page.ts` — unchanged. `delete_conversation` keeps its signature and, by decision 7, keeps resolving on an absent record, so the delete handler in `build_shelf_row` keeps working exactly as it does today.
- `src/pages/conversation_session.ts`, `src/pages/conversation_start_page.ts` — unchanged. `create_conversation` and `update_conversation_intent` keep their signatures.
- `src/conversation_history/sort_conversation_flow.ts`, `src/conversation_history/conversation_history_write_tools.ts`, `src/conversation_history/conversation_history_snapshot.ts`, `src/conversation_history/shelf.ts`, `src/conversation_history/conversation_history_read_tools.ts`, `src/conversation_history/conversation_history_overview.ts`, `src/conversation_history/abbreviated_transcript.ts`, `src/conversation_history/sort_proposal.ts` — unchanged. The first three call `read_conversation_by_id`, `read_conversations_for_user`, `sort_conversation`, and `move_conversations` with unchanged signatures; the rest import types only.
- `src/otis/dynamic_intents.ts` — unchanged. `has_any_conversation` returns early without a current user, so `count_conversations_for_user` is never called with an empty id.
- `src/otis/system_notices.ts` — unchanged; it imports `Stored_reply_status` as a type only.
- `src/thinking_visuals/thinking_visual_content.ts` — unchanged. `read_conversation_excerpt` calls `read_active_conversation` with its signature intact.
- `src/dev/conversation_history_console_helper.ts` — unchanged. It calls `read_conversations_for_user` after an explicit current-user check.
- The catch sites not touched by H2: the inner `try` in `handle_send` around `execute_pending_turn`, the three in `src/pages/onboarding/meet_otis_step.ts`, and the one in `resume_unfinished_turn` in `src/pages/conversation_page.ts`. Confirmed below under "The catch sites".
- `src/backup/` — `persistence_sweep.ts` enumerates the object stores at runtime and picks these stores up without naming them; `backup_archive.ts` walks their records generically. Step 6 touches `restore_backup.ts`, not this step.
- `src/diagnostics/` — the separate `thinking_machines_log` database and the logging flag stay raw.
- `src/dev/` — the reset helper, the dump helpers, and the gallery stay raw and permanently allowlisted.
- `src/main.ts`, `src/storage_failure_halt.ts`, `src/storage_failure_notice.ts` — the halt is installed and worded by Step 1 and is used unchanged here.
- `package.json`, `vite.config.ts`, `tsconfig.json` — no dependency, no alias, no test configuration change.
- `documentation/` — Step 7 owns every documentation change. See Documentation below.
- `Status.md` and `documentation/roadmap_and_milestones.md` — the session model's, never an agent's.

### `src/storage/seam/record_validation.ts`

One addition, no other change. The new block sits with the seven expectations, before the two combinators.

```ts
export function expect_one_of<Value_type extends string>(
  value: unknown,
  allowed_values: readonly Value_type[],
  field_path: string,
): Value_type {
  const string_value = expect_string(value, field_path);
  const match = allowed_values.find((candidate) => candidate === string_value);
  if (match === undefined) {
    throw new Record_validation_error({
      field_path,
      detail: `is not one of ${allowed_values.map((candidate) => JSON.stringify(candidate)).join(", ")} (received ${JSON.stringify(string_value)})`,
    });
  }
  return match;
}
```

`value` stays the first parameter as in every other block, and `field_path` stays the last argument at every call site, so the `join_field_path` call ends the line the way it does for the other blocks. The block is not a `Field_expectation` because of the extra parameter; it composes with the combinators through a closure where a caller needs that, and no caller in this step does. The module stays pure: it imports nothing and touches neither storage nor the DOM.

Comments in this addition: none. The rule is visible in the code.

### `src/storage/conversation_store.ts`

#### Imports

The module imports `conversation_categories_store_name`, `conversations_by_category_index_name`, `conversations_by_user_index_name`, `conversations_store_name`, `tool_results_by_turn_index_name`, and `tool_results_store_name` from `./indexed_db`, and nothing else from that module: the imports of `await_request`, `open_thinking_machines_database`, `run_multi_store_write_transaction`, and `run_write_transaction` go. From `./seam/database_seam` it imports `count_records_by_index_key`, `mutate_record`, `put_record`, `read_record`, `read_records_by_index_key`, `run_storage_transaction`, and the types `Record_change_answer` and `Storage_transaction_handle`. From `./seam/record_validation` it imports `expect_array`, `expect_non_empty_string`, `expect_number`, `expect_object`, `expect_one_of`, `expect_optional_array`, `expect_optional_non_empty_string`, `expect_optional_number`, `expect_optional_string`, `expect_string`, `expectation_allowing_absence`, `expectation_allowing_null`, `join_field_path`, and the type `Record_validator`. The imports of `Message_param` from `../anthropic/anthropic_types` and of `read_active_conversation_pointer` from `./session_state_store` stay.

After this step the module names no `IDB*` type, no `indexedDB`, no `open_thinking_machines_database`, and no `as Stored_` cast. Both `IDBKeyRange.only` on the index queries and the key checks live inside the seam.

#### The declarations and their comments

`Stored_request_failure_fields`, `Stored_reply_status`, `Stored_turn`, `Stored_conversation`, and `Sort_fields` keep their current shape and their current comments word for word: the comment above `Stored_request_failure_fields` about the shared tier-1 shape, the comment above `Stored_reply_status` about the loose-string mirror, the comments on `Stored_turn.send_attempt_count` and `Stored_turn.messages`, and the comments on `Stored_conversation.conversation_opening` and on the sort fields. They explain persisted semantics that the code does not show, and none of them describes code this step removes.

The comments that go with the code they described: the doc comment above `mutate_conversations_in_transaction`, which states that a conversation that does not exist is skipped, goes with that function — the skip is now a raise. `write_across_stores` carries no comment. Every other comment in the file stays, including the doc comment above `store_resolved_failure`, the doc comment above `record_send_attempt`, the one-line comment above `read_conversations_for_user` about creation order, the one above `move_conversations` about the category only, the one above `delete_conversation` about the three stores, and the one above `delete_categories_left_empty` about the counts being issued after the writes.

#### The validators

Two module-level literal lists carry the allowed values, typed against the interfaces so `tsc` checks each entry:

```ts
const turn_statuses: readonly Stored_turn["turn_status"][] = ["awaiting_reply", "ready_to_reveal", "complete"];

const stored_reply_statuses: readonly Stored_reply_status["status"][] = [
  "reply_truncated",
  "reply_empty",
  "refused",
  "context_exhausted",
  "tool_rounds_exhausted",
  "send_attempts_exhausted",
  "request_unreachable",
  "access_rejected",
  "provider_transient",
  "request_invalid",
];
```

The reply-status validator constructs one arm per discriminant, so a new arm in `Stored_reply_status` leaves the `switch` returning a value that does not fit it and fails `tsc` inside this function:

```ts
export const validate_stored_reply_status: Record_validator<Stored_reply_status> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const status = expect_one_of(record.status, stored_reply_statuses, join_field_path(field_path_prefix, "status"));
  switch (status) {
    case "reply_truncated": {
      const output_tokens = expect_optional_number(
        record.output_tokens,
        join_field_path(field_path_prefix, "output_tokens"),
      );
      return { status, ...(output_tokens === undefined ? {} : { output_tokens }) };
    }
    case "reply_empty": {
      const content_block_types_path = join_field_path(field_path_prefix, "content_block_types");
      return {
        status,
        content_block_types: expect_array(record.content_block_types, content_block_types_path).map(
          (entry, index) => expect_string(entry, `${content_block_types_path}[${index}]`),
        ),
      };
    }
    case "refused": {
      const category = expect_optional_string(record.category, join_field_path(field_path_prefix, "category"));
      const explanation = expect_optional_string(record.explanation, join_field_path(field_path_prefix, "explanation"));
      return {
        status,
        ...(category === undefined ? {} : { category }),
        ...(explanation === undefined ? {} : { explanation }),
      };
    }
    case "context_exhausted":
      return { status };
    case "tool_rounds_exhausted":
      return { status, round_limit: expect_number(record.round_limit, join_field_path(field_path_prefix, "round_limit")) };
    case "send_attempts_exhausted":
      return {
        status,
        attempt_limit: expect_number(record.attempt_limit, join_field_path(field_path_prefix, "attempt_limit")),
      };
    default: {
      const http_status = expect_optional_number(record.http_status, join_field_path(field_path_prefix, "http_status"));
      const error_type = expect_optional_string(record.error_type, join_field_path(field_path_prefix, "error_type"));
      const request_id = expect_optional_string(record.request_id, join_field_path(field_path_prefix, "request_id"));
      return {
        status,
        ...(http_status === undefined ? {} : { http_status }),
        ...(error_type === undefined ? {} : { error_type }),
        message: expect_string(record.message, join_field_path(field_path_prefix, "message")),
        ...(request_id === undefined ? {} : { request_id }),
      };
    }
  }
};
```

The turn validator, with the construction pattern that keeps an absent optional field absent:

```ts
export const validate_stored_turn: Record_validator<Stored_turn> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const send_attempt_count = expect_optional_number(
    record.send_attempt_count,
    join_field_path(field_path_prefix, "send_attempt_count"),
  );
  const resolved_status = expectation_allowing_absence(validate_stored_reply_status)(
    record.resolved_status,
    join_field_path(field_path_prefix, "resolved_status"),
  );
  const messages = expect_optional_array(record.messages, join_field_path(field_path_prefix, "messages")) as
    | Message_param[]
    | undefined;
  const message_id = expectation_allowing_absence(expectation_allowing_null(expect_string))(
    record.message_id,
    join_field_path(field_path_prefix, "message_id"),
  );
  return {
    turn_id: expect_non_empty_string(record.turn_id, join_field_path(field_path_prefix, "turn_id")),
    intent_id: expect_non_empty_string(record.intent_id, join_field_path(field_path_prefix, "intent_id")),
    user_prompt: expect_string(record.user_prompt, join_field_path(field_path_prefix, "user_prompt")),
    turn_status: expect_one_of(record.turn_status, turn_statuses, join_field_path(field_path_prefix, "turn_status")),
    created_at: expect_non_empty_string(record.created_at, join_field_path(field_path_prefix, "created_at")),
    // An optional field is added only when the stored record carries it: the seam's mutate puts the object this function builds, so a key written here holding undefined would become an own property of the stored record and would change the persisted shape on every write.
    ...(send_attempt_count === undefined ? {} : { send_attempt_count }),
    ...(resolved_status === undefined ? {} : { resolved_status }),
    ...(messages === undefined ? {} : { messages }),
    ...(message_id === undefined ? {} : { message_id }),
  };
};
```

`message_id` is `string | null | undefined` and is composed as `expectation_allowing_absence(expectation_allowing_null(expect_string))`, so a stored `null` survives as an own property holding `null` while an absent field stays absent. `messages` is validated by container only, as the master plan fixes, and is cast to `Message_param[]`; that cast names no `Stored_` type and does not reach the boundary test.

The conversation validator, with the same construction pattern and the recursive turn validation:

```ts
export const validate_stored_conversation: Record_validator<Stored_conversation> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const turns_path = join_field_path(field_path_prefix, "turns");
  const title = expect_optional_string(record.title, join_field_path(field_path_prefix, "title"));
  const summary = expect_optional_string(record.summary, join_field_path(field_path_prefix, "summary"));
  const category_id = expect_optional_non_empty_string(
    record.category_id,
    join_field_path(field_path_prefix, "category_id"),
  );
  const sorted_at = expect_optional_string(record.sorted_at, join_field_path(field_path_prefix, "sorted_at"));
  return {
    conversation_id: expect_non_empty_string(
      record.conversation_id,
      join_field_path(field_path_prefix, "conversation_id"),
    ),
    user_id: expect_non_empty_string(record.user_id, join_field_path(field_path_prefix, "user_id")),
    intent_id: expect_non_empty_string(record.intent_id, join_field_path(field_path_prefix, "intent_id")),
    created_at: expect_non_empty_string(record.created_at, join_field_path(field_path_prefix, "created_at")),
    conversation_opening: expect_object(
      record.conversation_opening,
      join_field_path(field_path_prefix, "conversation_opening"),
    ) as unknown as Message_param,
    turns: expect_array(record.turns, turns_path).map((turn, index) => validate_stored_turn(turn, `${turns_path}[${index}]`)),
    // An optional field is added only when the stored record carries it: the seam's mutate puts the object this function builds, so a key written here holding undefined would become an own property of the stored record and would change the persisted shape on every write.
    ...(title === undefined ? {} : { title }),
    ...(summary === undefined ? {} : { summary }),
    ...(category_id === undefined ? {} : { category_id }),
    ...(sorted_at === undefined ? {} : { sorted_at }),
  };
};
```

The nested prefix is what makes a failure inside a turn name its position: the seam calls `validate_stored_conversation` with no prefix, the conversation calls `validate_stored_turn` with `turns[0]`, and a missing `turn_id` there raises a `Record_validation_error` whose `field_path` is `turns[0].turn_id`, which the seam composes into `the record "<conversation_id>" in store "conversations", field "turns[0].turn_id"`.

Why the construction pattern matters, stated once for the reviewer and not repeated in the code: `mutate_record` in `src/storage/seam/database_seam.ts` gets the record, validates it, runs `change` on the validator's constructed value, re-validates that same constructed object, and puts it. The object that lands in the store is therefore the validator's construction. A validator that wrote `title: expect_optional_string(...)` unconditionally would give every untitled conversation an own property `title` holding `undefined`, and every later mutate would persist it. That is a change to the persisted shape and is forbidden by the frozen-shape rule. For `category_id` the consequence is narrower than it looks: IndexedDB evaluates the index key path and a property holding `undefined` yields no key, so the `by_category` index would still hold exactly the conversations with a category; what breaks is the shape itself, and any later reader that asks whether the key is present rather than what it holds.

#### The logical-absence errors

```ts
export class Conversation_absent_error extends Error {
  readonly conversation_id: string;

  constructor(parts: { conversation_id: string; operation: string }) {
    super(
      `The conversation "${parts.conversation_id}" is no longer in storage, so ${parts.operation} wrote nothing.`,
    );
    this.name = "Conversation_absent_error";
    this.conversation_id = parts.conversation_id;
  }
}

export class Turn_absent_error extends Error {
  readonly conversation_id: string;
  readonly turn_id: string;

  constructor(parts: { conversation_id: string; turn_id: string; operation: string }) {
    super(
      `The turn "${parts.turn_id}" is no longer in the conversation "${parts.conversation_id}", so ${parts.operation} wrote nothing.`,
    );
    this.name = "Turn_absent_error";
    this.conversation_id = parts.conversation_id;
    this.turn_id = parts.turn_id;
  }
}
```

Neither extends `Storage_failure` and neither goes through `report_storage_failure`, so neither halts the application. `operation` is the exported function's own name, passed by the function that raises.

#### The private helpers

```ts
async function mutate_conversation(
  conversation_id: string,
  operation: string,
  change: (conversation: Stored_conversation) => Record_change_answer,
): Promise<void> {
  const outcome = await mutate_record({
    store_name: conversations_store_name,
    key: conversation_id,
    validate: validate_stored_conversation,
    change,
  });
  if (outcome === "absent") throw new Conversation_absent_error({ conversation_id, operation });
}

function find_turn(conversation: Stored_conversation, turn_id: string, operation: string): Stored_turn {
  const turn = conversation.turns.find((candidate) => candidate.turn_id === turn_id);
  if (!turn) {
    throw new Turn_absent_error({ conversation_id: conversation.conversation_id, turn_id, operation });
  }
  return turn;
}
```

`mutate_conversation` replaces the current private function of the same name and keeps its name. No `create` argument is passed: a conversation is created only by `create_conversation`, and a mutation that finds nothing is the absence this step exists to report. A throw from `find_turn` happens inside the seam's change callback, which the seam runs inside its continuation wrapper, so the transaction aborts with nothing written and the promise rejects with the `Turn_absent_error`. `write_across_stores` and `mutate_conversations_in_transaction` are both deleted.

#### The reads

`create_conversation` keeps its signature and its return value. It builds the same `Stored_conversation` it builds today and writes it through one `put_record` with `store_name: conversations_store_name`, `record: conversation`, and `validate: validate_stored_conversation`, then returns the conversation. The seam validates and puts the caller's record, so the object returned and the record stored are the same object, exactly as today.

`read_conversations_for_user` keeps its signature. It is one `read_records_by_index_key` call with `store_name: conversations_store_name`, `index_name: conversations_by_user_index_name`, `index_key: user_id`, and `validate: validate_stored_conversation`, and it returns the result sorted with `compare_by_created_at`, as today. The seam checks the key and wraps it in `IDBKeyRange.only`, so an empty or otherwise unusable `user_id` raises a `Storage_failure` instead of matching every record in the index. That is one of the two cross-user read paths this step closes.

`count_conversations_for_user` keeps its signature and is one `count_records_by_index_key` call on the same store and index. It is the second cross-user read path.

`read_conversation_by_id` keeps its signature and is one `read_record` call with `store_name: conversations_store_name`, `key: conversation_id`, and `validate: validate_stored_conversation`. The `?? null` goes: the seam returns `null` for an absent record and raises for an unreadable one.

`read_active_conversation` is unchanged in body and signature: it reads the pointer through `read_active_conversation_pointer` from `./session_state_store` and calls `read_conversation_by_id` when the pointer is set. `session_state_store.ts` is Step 4's and stays raw for now.

`compare_by_created_at` and `build_pending_turn_record` are unchanged.

#### The single-record mutations

Each keeps its exported signature and its comments, and each names itself as the `operation`.

`update_conversation_intent` calls `mutate_conversation(conversation_id, "update_conversation_intent", …)`; the change sets `conversation.intent_id` and returns `"changed"`.

`append_turn_to_conversation` calls `mutate_conversation(conversation_id, "append_turn_to_conversation", …)`; the change pushes the caller's turn onto `conversation.turns` and returns `"changed"`. The pushed object is the caller's own, not a constructed one; the seam re-validates the whole conversation before the put, so a turn that does not satisfy `validate_stored_turn` is refused rather than written.

`store_reply_awaiting_reveal` calls `mutate_conversation(conversation_id, "store_reply_awaiting_reveal", …)`; the change resolves the turn through `find_turn(conversation, turn_id, "store_reply_awaiting_reveal")`, sets `messages`, `message_id`, and `turn_status` to `"ready_to_reveal"`, and returns `"changed"`. The `if (turn)` guard goes.

`store_resolved_failure` calls `mutate_conversation(conversation_id, "store_resolved_failure", …)`; the change resolves the turn through `find_turn`, sets `resolved_status`, `messages`, `message_id`, and `turn_status` to `"complete"`, and returns `"changed"`.

`record_send_attempt` keeps its return type `Promise<number>`. It declares `let recorded_attempt_count = 0`, calls `mutate_conversation(conversation_id, "record_send_attempt", …)` whose change resolves the turn through `find_turn`, assigns `recorded_attempt_count = (turn.send_attempt_count ?? 0) + 1`, writes it to `turn.send_attempt_count`, and returns `"changed"`; then it returns `recorded_attempt_count`. The zero can no longer escape: either the mutation wrote and the count is at least one, or the function raised. That is the half of H3 about the send-attempt cap.

`mark_turn_revealed` calls `mutate_conversation(conversation_id, "mark_turn_revealed", …)`; the change resolves the turn through `find_turn`, returns `"unchanged"` when `turn.turn_status !== "ready_to_reveal"`, and otherwise sets `turn.turn_status = "complete"` and returns `"changed"`. Decision 6 above states why a turn found in another status is not an error.

#### `sort_conversation`

One `run_storage_transaction` over `[conversations_store_name, conversation_categories_store_name]`. Inside `operate`, in this order:

1. Declare `const previous_category_ids = new Set<string>()`.
2. Issue `handle.mutate_record` on `conversations_store_name` with `key: conversation_id` and `validate: validate_stored_conversation`.
3. Its `change` callback adds `conversation.category_id` to `previous_category_ids` when the conversation has one, writes `title`, `summary`, `category_id` from `sort_fields` and `sorted_at` from `new Date().toISOString()`, and returns `"changed"`.
4. Its `receive_outcome` continuation throws `new Conversation_absent_error({ conversation_id, operation: "sort_conversation" })` when the outcome is `"absent"`, and otherwise calls `delete_categories_left_empty(handle, previous_category_ids, sort_fields.category_id)`.

The emptied-category counts are issued from that continuation, which runs after the mutate's put has been issued, so each count on the `by_category` index sees the new state — the ordering the current `after_all_writes` callback provides. A throw in the continuation is recorded by the seam's wrapper, aborts the transaction, and rejects the promise with the `Conversation_absent_error`; nothing was written.

#### `move_conversations`

One `run_storage_transaction` over `[conversations_store_name, conversation_categories_store_name]`. Inside `operate`:

1. Declare `const previous_category_ids = new Set<string>()` and `const remaining_ids = [...conversation_ids]`.
2. Declare a local `mutate_next` that shifts the next id; when there is none it calls `delete_categories_left_empty(handle, previous_category_ids, category_id)` and returns.
3. For an id, `mutate_next` issues `handle.mutate_record` on `conversations_store_name` with that key and `validate: validate_stored_conversation`, whose `change` adds the conversation's current `category_id` to `previous_category_ids` when it has one, sets `conversation.category_id = category_id`, and returns `"changed"`.
4. Its `receive_outcome` continuation throws `new Conversation_absent_error({ conversation_id, operation: "move_conversations" })` on `"absent"`, and otherwise calls `mutate_next()`.
5. `operate` calls `mutate_next()` once to start the chain.

A comment at `mutate_next` states the rule that the code does not show: the mutates are chained rather than issued together because the emptied-category counts have to be issued after the last conversation's put, and the chain is what puts them there.

Because one absent id aborts the transaction, a `move_conversations` over several ids is now all or nothing, where today the present ones were written and the absent ones skipped. That is the master plan's rule applied to a multi-record operation; see Risks.

#### `delete_conversation`

One `run_storage_transaction` over `[conversations_store_name, conversation_categories_store_name, tool_results_store_name]`. Inside `operate`:

1. Issue `handle.get_record` on `conversations_store_name` with `key: conversation_id` and `validate: validate_stored_conversation`.
2. Its `receive_record` continuation returns immediately when the record is `null` — decision 7 — and otherwise, in this order: `handle.delete_record` on `conversations_store_name` with the same key; `delete_tool_results_of_turns(handle, conversation.turns.map((turn) => turn.turn_id))`; `delete_categories_left_empty(handle, new Set(conversation.category_id ? [conversation.category_id] : []))` with no kept category.

The conversation's own delete is issued before the category count, so the count sees the conversation gone, which is what makes an emptied category vanish. The transaction holds a pending request throughout, so it cannot auto-commit between the steps.

#### `delete_categories_left_empty`

The function keeps its name and its comment and takes the handle instead of the transaction:

```ts
function delete_categories_left_empty(
  handle: Storage_transaction_handle,
  previous_category_ids: ReadonlySet<string>,
  kept_category_id?: string,
): void {
  for (const category_id of previous_category_ids) {
    if (category_id === kept_category_id) continue;
    handle.count_records_by_index_key({
      store_name: conversations_store_name,
      index_name: conversations_by_category_index_name,
      index_key: category_id,
      receive_count: (count) => {
        if (count === 0) {
          handle.delete_record({ store_name: conversation_categories_store_name, key: category_id });
        }
      },
    });
  }
}
```

`count_records_by_index_key` on the handle and the `IDBKeyRange.only` the seam builds replace today's `by_category.count(IDBKeyRange.only(category_id))`, and the delete of the emptied category is issued from the count's continuation. The emptied-category rule stays here as domain logic, as the master plan requires.

#### `delete_tool_results_of_turns`

```ts
export function delete_tool_results_of_turns(handle: Storage_transaction_handle, turn_ids: string[]): void {
  for (const turn_id of turn_ids) {
    handle.get_primary_keys_by_index_key({
      store_name: tool_results_store_name,
      index_name: tool_results_by_turn_index_name,
      index_key: turn_id,
      receive_keys: (keys) => {
        for (const key of keys) handle.delete_record({ store_name: tool_results_store_name, key });
      },
    });
  }
}
```

This is the one export whose signature the master plan changes. The keys the seam hands back are the compound `[turn_id, tool_use_id]` primary keys, each already checked as a usable key on the way out, so the following `delete_record` never receives an opaque value. An empty `turn_ids` issues no request, which is safe inside `delete_conversation` because the conversation's own delete is already pending.

### `src/storage/user_database_deletion.ts`

Two changes, no others.

The import from `./conversation_store` narrows to `import type { Stored_conversation } from "./conversation_store";`. The module can no longer call `delete_tool_results_of_turns`, because it has an `IDBTransaction` and not a `Storage_transaction_handle`, and it stays on `run_multi_store_write_transaction` until Step 5.

The module gains a private copy of today's raw function, placed below `delete_user_database_records`:

```ts
// A private copy of the raw tool-result deletion the conversation store held before it moved onto the seam. This module still runs on one raw multi-store transaction and has no seam handle to hand over; the copy goes in Step 5 with the rest of the module's raw code.
function delete_tool_results_of_turns_in_transaction(transaction: IDBTransaction, turn_ids: string[]): void {
  const tool_results = transaction.objectStore(tool_results_store_name);
  const by_turn = tool_results.index(tool_results_by_turn_index_name);
  for (const turn_id of turn_ids) {
    const keys_request = by_turn.getAllKeys(IDBKeyRange.only(turn_id));
    keys_request.onsuccess = () => {
      for (const key of keys_request.result) tool_results.delete(key);
    };
  }
}
```

The call inside `delete_user_database_records` becomes `delete_tool_results_of_turns_in_transaction(transaction, conversation.turns.map((turn) => turn.turn_id))`. The module's import list from `./indexed_db` gains `tool_results_by_turn_index_name`; `tool_results_store_name` is already imported.

Everything else in the module stays: `assert_usable_user_id`, the store-name list, the `getAll` and `getAllKeys` calls, the two keyed deletes, and the meetings prefix range. The module keeps its `as Stored_conversation[]` cast and therefore stays on the boundary allowlist under the Step 5 group. The comment above the copy is the one place in this step where a comment records a temporary arrangement, because the arrangement is not visible in the code and a reader would otherwise read the duplication as an oversight.

### `src/pages/prompt_box.ts`

One change, in `handle_send`, and nothing else in the file. The import from `../storage/conversation_store` gains `Conversation_absent_error` beside `append_turn_to_conversation` and `build_pending_turn_record`.

Today the call sits bare between the state reset and the clearing of the text area:

```ts
await append_turn_to_conversation(conversation_id, pending_turn);
prompt_input.value = "";
clear_turn_draft();
```

It becomes:

```ts
try {
  await append_turn_to_conversation(conversation_id, pending_turn);
} catch (caught_error) {
  // The text and the draft are the person's only copy of what they typed, so a conversation that is gone from storage must not take them with it.
  if (!(caught_error instanceof Conversation_absent_error)) throw caught_error;
  status_line.textContent =
    "This conversation no longer exists in storage, so the turn was not sent and your text has been kept.";
  send_button.disabled = false;
  return;
}
prompt_input.value = "";
clear_turn_draft();
```

The four observable effects the master plan names: the text area keeps `user_prompt` because `prompt_input.value = ""` is not reached; the persisted draft survives because `clear_turn_draft()` is not reached; the send control is enabled again; and `on_turn_sent()` is not called, so the conversation page stays idle instead of rendering a thinking state for a turn that was never stored. The status line holds one English sentence, written here and not in the catalog, per the master plan's "Error text is English and never translated".

Any other error, a `Storage_failure` included, is rethrown and leaves `handle_send` exactly as it does today: the promise the click listener discards with `void` rejects, and the send control stays disabled. The inner `try` around `execute_pending_turn` and its `finally` are untouched, and no catch is widened.

### Documentation

No file under `documentation/` changes in this step. The master plan assigns every documentation change to Step 7, where `documentation/platform/data_and_storage.md` gains the seam section in place of the transaction-helpers paragraph and its "Unreadable stored data" section gains the mid-session halt, and `documentation/platform/technology.md`'s Testing section gains the boundary test and the harness.

Two statements elsewhere in `documentation/` stay true after this step and need no correction now or at the close. `documentation/platform/data_and_storage.md` states that `sort_conversation`, `move_conversations`, and `delete_conversation` each run as one multi-store transaction with the conversation's own write first, then a count on the `by_category` index for each category the conversations left, then the deletion of every emptied category, and that `delete_conversation` also removes the conversation's `tool_results` rows; that is exactly what the handle versions do. `documentation/experience/conversation_history.md` states that `category_id` is present exactly while the conversation has a category, which is what the `by_category` index relies on; the validators' construction pattern is what keeps that true through every mutate.

`Status.md` and `documentation/roadmap_and_milestones.md` are updated by the session model, never by an agent.

### Tests

This section is the test agent's whole specification. The test agent writes the tests from it and from the new code, and reports a test that fails against the code as a finding rather than changing the source.

#### `tests/storage/conversation_store.test.ts` — extended

The file's first line becomes `import "fake-indexeddb/auto";`. `describe`, `it`, `expect`, `beforeEach`, and `afterEach` are imported from `vitest` explicitly. Source is imported through the `@src` alias: `@src/storage/conversation_store`, `@src/storage/indexed_db` for the store and index names and the opener, and `@src/storage/seam/storage_failure` for `Storage_failure`, `register_storage_failure_handler`, and `clear_storage_failure_handler`. `fake-indexeddb` is not added to any global setup. The existing cases for `compare_by_created_at` and `build_pending_turn_record` stay as they are; neither reads `indexedDB`. `tests/storage/person_information_store.test.ts` is the reference for the harness shape and is the file the test agent reads for it.

Helpers, all private to this file:

- `reset_database` — deletes `thinking_machines` through `indexedDB.deleteDatabase`, resolving on `onsuccess` and on `onblocked`. Called in `beforeEach` before every case.
- A raw put helper that opens the database through `open_thinking_machines_database`, puts one record into a named store in a `readwrite` transaction, resolves on the transaction's `oncomplete`, and closes the database. It seeds conversations, categories, and tool results, including malformed ones the store's own writers could not produce.
- A raw get helper on the same pattern, returning the stored record as it lies, so a case can assert on `Object.keys`.
- A raw get-all helper for a store, so a case can assert which categories and which tool results survived.
- A counting halt handler registered in `beforeEach` through `register_storage_failure_handler` and cleared in `afterEach` through `clear_storage_failure_handler`.

Seeding shapes the cases use: a conversation is `{ conversation_id, user_id, intent_id, created_at, conversation_opening: { role: "user", content: "opening" }, turns: [] }` plus whichever sort fields the case needs; a turn is `{ turn_id, intent_id, user_prompt, turn_status, created_at }` plus whichever optional fields the case needs; a category is `{ category_id, user_id, name, created_at }`; a tool result is `{ turn_id, tool_use_id, tool_name, result: { outcome: "ok", record: {} } }`, put without an explicit key because the store's key path is `["turn_id", "tool_use_id"]` and the `turn_id` field is what the `by_turn_id` index reads.

Behaviours asserted:

- `read_conversation_by_id` returns `null` for an id with no record, and the halt handler is not called.
- `read_conversations_for_user` returns the empty list for a user with no conversations, and `count_conversations_for_user` returns zero for the same user.
- `create_conversation` stores the record, returns it, and `read_conversation_by_id` reads it back with the same `conversation_id`, `user_id`, `intent_id`, `conversation_opening`, and an empty `turns`.
- A stored conversation whose first turn has no `turn_id` raises a `Storage_failure` from `read_conversation_by_id`, the message names `turns[0].turn_id`, the read does not return `null`, and the halt handler is called exactly once.
- A stored conversation whose `conversation_opening` is a string raises a `Storage_failure` naming `conversation_opening`; a stored turn whose `messages` is an object rather than an array raises one naming `turns[0].messages`. A `conversation_opening` that is an object of any inner shape reads back without complaint, because SDK types are validated by container only.
- A stored turn whose `turn_status` is a string outside the three literals raises a `Storage_failure` naming `turns[0].turn_status`.
- A stored turn whose `resolved_status.status` is unknown raises a `Storage_failure` naming `turns[0].resolved_status.status`; a stored turn whose `resolved_status` is `{ status: "tool_rounds_exhausted", round_limit: "ten" }` raises one naming `turns[0].resolved_status.round_limit`; a well-formed `{ status: "refused", explanation: "…" }` reads back with the same keys and no others.
- `read_conversations_for_user` returns one user's conversations only: with conversations seeded for two users it returns the first user's, sorted by `created_at` oldest first, and never the second user's.
- `read_conversations_for_user("")` raises a `Storage_failure` rather than returning every user's records, and the halt handler is called once. The same for `count_conversations_for_user("")`.
- Each raise-on-absent mutation, called on an id with no record, rejects with a `Conversation_absent_error`, the error is not an instance of `Storage_failure`, the message names the conversation id, and the halt handler is not called: `update_conversation_intent`, `append_turn_to_conversation`, `store_reply_awaiting_reveal`, `store_resolved_failure`, `record_send_attempt`, `mark_turn_revealed`, `sort_conversation`, and `move_conversations`.
- With a conversation holding one turn, calling `store_reply_awaiting_reveal`, `store_resolved_failure`, `record_send_attempt`, or `mark_turn_revealed` with a `turn_id` that is not in it rejects with a `Turn_absent_error` naming both the conversation and the turn, the error is not a `Storage_failure`, the halt handler is not called, and a raw get shows the conversation unchanged.
- `append_turn_to_conversation` appends the turn and a read gives it back; a second append leaves two turns in order.
- `record_send_attempt` returns one on the first call and two on the second, and a raw get shows `send_attempt_count` persisted as two.
- `store_reply_awaiting_reveal` sets the turn's `messages`, `message_id`, and `turn_status` to `"ready_to_reveal"`; `store_resolved_failure` sets `resolved_status`, `messages`, `message_id`, and `turn_status` to `"complete"`.
- `mark_turn_revealed` on a turn in `ready_to_reveal` sets it to `complete`. On a turn already `complete` it resolves without error, the halt handler is not called, and a raw get shows the record byte-for-byte as it was — this is the decided behaviour for a turn found in another status.
- A mutation over a conversation whose optional fields are absent leaves no own `undefined` property behind. Seed a conversation raw without `title`, `summary`, `category_id`, and `sorted_at`, holding one turn without `send_attempt_count`, `resolved_status`, `messages`, and `message_id`; run `append_turn_to_conversation`; then raw-get the record and assert that `Object.keys` of the conversation includes none of the four sort-field names and that `Object.keys` of the first turn includes none of the four optional turn-field names. This is the assertion that the persisted shape did not change.
- `sort_conversation` writes `title`, `summary`, `category_id`, and `sorted_at`; the category the conversation left is deleted when no other conversation is in it, and the category it moved into is kept. A second case seeds a second conversation in the source category and asserts that the source category survives.
- `move_conversations` over two conversations in one transaction gives both the new `category_id`, deletes the emptied source category, and keeps the destination category.
- `delete_conversation` removes the conversation record, removes its `tool_results` rows, and deletes the category it left empty. Seed two turns with two tool-result rows each and one tool-result row belonging to a turn of another conversation; assert that the other conversation's row survives.
- `delete_conversation` on an id with no record resolves without error, the halt handler is not called, and a raw get-all of `conversations`, `conversation_categories`, and `tool_results` shows nothing changed — this is the decided behaviour.
- `read_active_conversation` returns `null` when no current user and no pointer are in localStorage, without touching the database.

#### `tests/storage/seam/record_validation.test.ts` — extended

- `expect_one_of` returns the value when it is one of the allowed values, and the returned value is typed as the union rather than as `string`.
- `expect_one_of` throws a `Record_validation_error` for a string outside the list, for a non-string, for `undefined`, and for `null`; the error's `field_path` is the one it was given, and the message names the allowed values and the received value.

#### `tests/pages/prompt_box.test.ts` — extended

The existing file covers the sizing controls only and never reaches `handle_send`; its cases stay. H2's behaviour needs new cases, driven through the Send button's click, since `create_prompt_box` takes a session object and exposes no other way in.

Module stubs, with `vi.mock` and a factory that spreads `await importActual(...)` so every export the module has keeps its real identity:

- `@src/storage/conversation_store` — `append_turn_to_conversation` replaced by a `vi.fn()`. `build_pending_turn_record` and `Conversation_absent_error` stay real, because `handle_send` builds a real turn record and because `instanceof Conversation_absent_error` only matches when the test throws the same class the source imports.
- `@src/storage/session_state_store` — `clear_turn_draft` and `save_turn_draft` replaced by `vi.fn()`, `read_turn_draft` returning `null`, so the cases can assert that the draft was not cleared without seeding a user roster.
- `@src/storage/technical_config_storage` — `read_stored_api_key` returning a non-empty string, so `handle_send` passes its first guard.
- `@src/storage/user_store` is not stubbed. The existing file mocks nothing; its `beforeEach` clears both storage areas and creates a real user through `create_user`, and its sizing cases read and write that user through the real `read_current_user` and `update_current_user`. The new cases run under that same real user. `vi.mock` is hoisted and applies to the whole file, so the three stubs above are file-wide; they are harmless to the sizing cases because those never reach `handle_send`, and `read_turn_draft` returning `null` matches an empty storage.

The session handed to `create_prompt_box` is a plain object with `get_intent` returning an intent from `available_intents` in `@src/otis/otis_prose_layers`, `get_conversation_id` returning a fixed id, `set_intent` resolving, and `persist_if_needed` resolving. `on_turn_sent` is a `vi.fn()`. `execute_request_on_send` is `false` in the control case, so no turn execution is attempted.

Cases, each clicking the Send button with a non-empty textarea value and awaiting the pending microtasks:

- With `append_turn_to_conversation` rejecting with `new Conversation_absent_error({ conversation_id, operation: "append_turn_to_conversation" })`: the textarea still holds the typed text; `clear_turn_draft` was not called; the Send button is not disabled; `on_turn_sent` was not called; and the status line holds exactly `This conversation no longer exists in storage, so the turn was not sent and your text has been kept.`
- With `append_turn_to_conversation` resolving and `execute_request_on_send: false`: the textarea is empty, `clear_turn_draft` was called once, `on_turn_sent` was called once, and the status line is empty. This is the control that shows the four effects above are the failure path and not the normal one.
- With `append_turn_to_conversation` rejecting with a `Storage_failure`: the status line does not hold the sentence, the Send button stays disabled, and `on_turn_sent` was not called — the error is rethrown and leaves `handle_send` as it does today. The rejection escapes the click listener, which discards the promise with `void`; if the runner reports that escaped rejection as a failure and no handler on the test's side suppresses it, the case is dropped and reported to the session model as a finding. The source is not changed to accommodate it.

#### `tests/storage/seam_boundary.test.ts` — three edits, no others

- Delete the allowlist entry `"src/storage/conversation_store.ts"`.
- Delete the comment line `// Removed by Step 3.` that grouped it, since the group is now empty.
- Update the header comment above the array, which states the number of entries in words, from "Twenty" to "Nineteen".

`src/storage/user_database_deletion.ts` stays on the list under the Step 5 group: it keeps `open_thinking_machines_database`, `IDBTransaction`, `IDBKeyRange`, and the `as Stored_conversation[]` cast. The entry cannot be left in place for the conversation store: the test's third assertion fails when an allowlist entry no longer matches any forbidden pattern, and after this step the module matches none. That is the ratchet.

#### Behaviours to keep green without changing their files

- `tests/pages/conversation_page.test.ts` mocks the store module partially with `vi.mock` and replaces `read_active_conversation` and `mark_turn_revealed` by name, and also mocks `read_tool_results_for_turns` from the tool result store. Both replaced functions keep their exported names and signatures under this step, so the file needs no change.
- `tests/otis/conversation_turn.test.ts` imports only the `Stored_turn` type and tests pure helpers; it reaches no storage and needs no change.
- Every other test that names the module imports `Stored_conversation` or `Stored_turn` as types only and needs no change.

### Verification

Run these as separate invocations, never chained, never in parallel.

- `npx tsc`
- `npx vitest run tests/storage/conversation_store.test.ts`
- `npx vitest run tests/storage/seam/record_validation.test.ts`
- `npx vitest run tests/pages/prompt_box.test.ts`
- `npx vitest run tests/storage/seam_boundary.test.ts`
- `npx vitest run tests/pages/conversation_page.test.ts`

The last file is not edited by this step and is run once as a confirmation: it partially mocks the store module, whose real code now imports the seam, so its module graph changed even though its cases did not.

Never `npm test`. The gate is `tsc` clean plus these five edited files and the one confirmation file green.

If `tsc` reports `Fatal process out of memory`, or many tests crash at once with no assertion behind them: stop and report. Do not retry.

### The catch sites

Confirmed against the code. In every case where a `Storage_failure` is involved, `report_storage_failure` in `src/storage/seam/storage_failure.ts` calls the halt handler before it throws, so the notice has already replaced the application root and any status text lands in a replaced root. The two logical-absence errors never go through that path and never halt.

- `handle_send` in `src/pages/prompt_box.ts`. Its existing `try` wraps `execute_pending_turn` only; the `append_turn_to_conversation` call above it is outside it. This step adds a second, narrow `try` around that call alone, catching `Conversation_absent_error` and rethrowing everything else. The existing `try`, its `catch` calling `on_reply_failed`, and its `finally` re-enabling the send control are untouched. H3's raises reach this `catch` through `execute_pending_turn` and render as a failed turn with the error's message.
- The `catch` in `resume_unfinished_turn`, nested inside `initialize_conversation_page` in `src/pages/conversation_page.ts`, around its `execute_pending_turn` call. It renders the waiting area as `failed` with the caught error's message. This is the site the master plan names for H3, and it is unchanged: a `Turn_absent_error` from `record_send_attempt`, `store_reply_awaiting_reveal`, or `store_resolved_failure` shows as a failed turn naming the conversation, the turn, and the write that did not land.
- The three catches in `src/pages/onboarding/meet_otis_step.ts` — the initial-load catch, the `submit_new_turn` catch around `append_meeting_turn`, and the `run_pending_turn` catch. They belong to the meeting store and the user context and are not changed. `run_pending_turn` can see a `Storage_failure` from this store only through `read_active_conversation`, which the meeting path does not call.

Five paths reach this store's errors without a catch and are named so the reviewer does not look for one. None of them is changed; the master plan forbids changing catch sites and this step adds none beyond H2's.

- `handle_reveal` in `src/pages/conversation_page.ts` awaits `mark_turn_revealed` inside a `try`/`finally` with no `catch`, from a click listener that discards the promise with `void`. A `Conversation_absent_error` there — the conversation deleted in another tab while the reveal button is on screen — becomes an unhandled rejection that `install_uncaught_error_logging` logs. This is why decision 6 keeps a turn found in another status from raising: that case is a race over intact data and would otherwise be the common way into this path.
- The delete handler built in `build_shelf_row` in `src/pages/home_page.ts` awaits `delete_conversation` inside an `async` click listener with no `catch`. Decision 7 keeps an absent record from raising there, so only a `Storage_failure` can reach it, and by then the halt has replaced the root.
- `void session.set_intent(intent)` in `src/pages/conversation_start_page.ts` reaches `update_conversation_intent` through `begin_new_conversation_session` in `src/pages/conversation_session.ts`, which calls it only once `is_persisted` is true. A `Conversation_absent_error` there is an unhandled rejection. `resume_conversation_session`'s `set_intent` has no caller.
- `drive_tool_loop` in `src/anthropic/anthropic_client_seam.ts` awaits `dispatch(block)` with no `try` around it, so a `Conversation_absent_error` raised by `sort_conversation` or `move_conversations` inside `apply_conversation_history_write_effect` in `src/conversation_history/conversation_history_write_tools.ts` rejects `run_otis_turn` and lands in `handle_send`'s existing catch or in `resume_unfinished_turn`'s catch, where it renders as a failed turn. That is the same rendering H3 gets and needs no new code.
- `read_conversation_excerpt` in `src/thinking_visuals/thinking_visual_content.ts` awaits `read_active_conversation`, is awaited by `build_soundscape_context`, and reaches the UI through `request_soundscape`, which `create_soundscape` in `src/thinking_visuals/visuals/soundscape.ts` calls as a discarded promise with no rejection handler. A `Storage_failure` there becomes an unhandled rejection after the halt has already replaced the root.

### Risks and open points

- The handle expressed every operation this store needs, so Step 1 is not revisited. `sort_conversation` and `move_conversations` need `mutate_record` with an outcome continuation and `count_records_by_index_key`; `delete_conversation` needs `get_record`, `delete_record`, and the same count; `delete_tool_results_of_turns` needs `get_primary_keys_by_index_key` and `delete_record`. All seven are on `Storage_transaction_handle` in `src/storage/seam/database_seam.ts` as Step 1 built them, and the ordering the emptied-category rule depends on falls out of issuing each follow-up request from a continuation. Nothing in this store wanted an operation the handle does not have.
- The temporary duplication in `src/storage/user_database_deletion.ts` is deliberate. `delete_tool_results_of_turns_in_transaction` there and `delete_tool_results_of_turns` in the conversation store do the same work through two mechanisms until Step 5 moves the whole module onto the handle. Until then a change to one has to be made to the other, and the comment above the copy says so. The copy keeps the module's `as Stored_conversation[]` cast and its raw range delete, which is why it stays on the boundary allowlist.
- `move_conversations` is now all or nothing. Today an id with no record is skipped and the other conversations are still moved; from this step on the first absent id throws from the outcome continuation, which aborts the transaction and rolls back every move already issued. That follows the master plan's rule, but it is a behaviour change the reviewer should confirm is wanted: the one caller, `apply_conversation_history_write_effect` in `src/conversation_history/conversation_history_write_tools.ts`, validates every id against the snapshot in `evaluate_move` before it calls, so the case needs a deletion between the snapshot read and the write.
- `mark_turn_revealed` no longer distinguishing a turn in another status from a turn that is there is decision 6, and it rests on `handle_reveal` in `src/pages/conversation_page.ts` having no catch. If the reviewer would rather have the status mismatch raise, the honest companion change is a catch in `handle_reveal`, which the master plan's "they stay as they are" rule about catch sites does not cover, since `handle_reveal` is not one of the five sites it names. The master plan's Step 3 sentence "the existing catch in `src/pages/conversation_page.ts` renders it as a failed turn" is true of `resume_unfinished_turn` and not of `handle_reveal`; that is the one place the code did not match the master plan's description.
- `delete_conversation` resolving on an absent record is decision 7 and is the one raise-on-absent the master plan's wording could be read as requiring. The reasoning is written out under that decision; the reviewer should weigh it against the alternative, which is a raise plus an unhandled rejection in the delete handler and a stale row left on screen.
- `resolved_status` is validated by construction rather than by container, which is heavier than the master plan's "shallow". The driver is the boundary test: from this step on the module may hold no `as Stored_` cast, and a container-only check cannot produce a `Stored_reply_status` without one. If the reviewer prefers a container-only check, the only way to keep the boundary test green is to widen the field's declared type or to add a cast helper that exists purely to dodge the pattern, and both are worse.
- One drift `tsc` cannot see: a status added to `Stored_reply_status` and handled in the `switch` but not added to `stored_reply_statuses` would be rejected at read time by `expect_one_of`. The reverse drift — a status added to the list but not to the `switch` — fails `tsc` in the `default` arm. The same asymmetry applies to `turn_statuses`. It is small and it is named here rather than guarded with a type-level coverage check, which would be cleverness for its own sake.
- `append_turn_to_conversation` puts the caller's turn object rather than a constructed one, because the seam mutates and puts the conversation the validator built while the pushed turn is the object the caller handed in. `build_pending_turn_record` in this module builds a turn with no optional field set, so no own `undefined` property can enter that way today, and the seam re-validates the whole conversation before the put. A future caller that hands in a turn holding an explicit `undefined` would persist it; the test that asserts `Object.keys` after a mutate is what would catch that.
- `delete_tool_results_of_turns` uses the index-key route because the master plan fixes it. The handle also offers `delete_records_with_key_prefix`, and `tool_results` is keyed `[turn_id, tool_use_id]` with `tool_use_id` always a string, so one prefix delete per turn would do the same work with fewer requests and without the `by_turn_id` index. The reviewer may weigh that for Step 5, where `src/storage/user_database_deletion.ts` faces the same choice; it is deliberately not taken here.
- Two of the four cross-user read paths close in this step. `read_categories_for_user` in `src/storage/conversation_category_store.ts` and `read_custom_styles_for_user` in `src/storage/custom_style_store.ts` still pass `user_id` bare to `getAll` and stay open until Step 5. `src/pages/home_page.ts` reads conversations and categories together in one `Promise.all`, so after this step the two halves of that read have different key discipline until Step 5 evens it out.
- Every database assertion runs against `fake-indexeddb`, not against a browser. The operations this step relies on are keyed gets and puts, an index `getAll`, an index `count`, an index `getAllKeys`, and keyed deletes, all inside one transaction; the part worth one browser check at the close is that a count issued from a mutate's outcome continuation sees the put that preceded it, since the emptied-category rule rests on it.
- `expect_one_of` is a change to a seam module inside a store step. It is small, pure, and additive, and no existing caller of `src/storage/seam/record_validation.ts` changes behaviour, but the reviewer should confirm that adding a block here rather than deferring it to Step 4 is the right order.
