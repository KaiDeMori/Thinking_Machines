# Storage seam — the master plan

One layer owns every contact with IndexedDB, localStorage, and sessionStorage. The store modules express intent through it. The layer provides the mechanics, validates every key and every record, and raises on anything it cannot read. This document is the sole basis for the work beside the code and `documentation/`. It restates everything it depends on. The two earlier documents `data_loss_prevention_analysis.md` and `data_loss_prevention_the_real_fix.md` are not consulted, whether or not they still exist.

Register: plain, precise engineering English. No line numbers anywhere in this plan or in the step plans; refer to files, functions, sections, and concepts by name.

## How this plan is used

- This document is the master plan: the decisions, the contract of the seam, the steps, and the gates. It holds no signatures and no line-level instructions.
- For each step, an Opus agent writes a detailed plan `Tasks/storage_seam_step_<n>_<name>.md` in the form of `Tasks/user_management.md`: Files, one section per changed file, Documentation, Tests, Verification, Risks and open points. The detailed plan reasons from the code, from `documentation/`, and from this document only.
- A Sonnet agent runs an adversarial review of each detailed plan against the code before implementation. The session model judges every finding. Agent findings are claims, not facts.
- A Sonnet agent implements the step's source changes from the reviewed plan, without opening `tests/`; its gate is `tsc` clean. The session model verifies the result against the code.
- A second Sonnet agent then writes and updates the step's tests from the plan's Tests section and the new code, treating the existing tests as replaceable, and runs the touched files. A test that fails against the code is reported to the session model as a finding, never resolved by touching the source. The rule is stated in `prompts/Workflows_and_reviews.md`.
- Every agent prompt carries the section "Constraints for every agent" verbatim, plus the step's own section of this document.
- `Status.md` and `documentation/roadmap_and_milestones.md` are updated by the session model, never by an agent.

## The defect this work removes

One failure pattern, in three steps:

1. A read of persisted data hits something unexpected: a `JSON.parse` throw, a missing key, a renamed or missing field, an IndexedDB lookup that returns `undefined`.
2. The code substitutes a default and continues: `null`, `undefined`, `[]`, `{}`, `?? fallback`, `catch { return [] }`.
3. A later write persists the substitute, or a deletion is decided from it.

Two destructive shapes follow: an overwrite of an intact record with the degraded value, and a sweep by a predicate computed from a degraded read.

Two decisions in the current code produce every instance:

- The casts at the storage boundary. `JSON.parse(raw) as Stored_user[]`, `store.get(id) as IDBRequest<Stored_notebook | undefined>`, `get_request.result as Stored_conversation | undefined`. After such a cast the type system describes nothing. A record whose shape drifted is indistinguishable from a correct one until a field is dereferenced.
- Raw storage APIs spread across every module. Eight modules under `src/storage/` hand-write request plumbing, key handling, `onsuccess` chaining, and transaction lifecycle. A rule about that plumbing lives in a person's head and is rediscovered per module.

One browser behaviour makes the second decision dangerous beyond untidiness: `IDBIndex.getAll(undefined)` matches every record in the index, while `IDBObjectStore.delete(undefined)` throws. Adjacent lines, opposite failure modes, nothing in the source naming either rule. Code whose behaviour is not determined by the code cannot be reviewed.

### The open findings

Each finding names the file and function it lives in today and the step that closes it. The identifiers are labels for the checklist under "What done means".

- H2 — `handle_send` in `src/pages/prompt_box.ts` clears the text area and the persisted draft after `append_turn_to_conversation` resolves. `mutate_conversations_in_transaction` in `src/storage/conversation_store.ts` resolves successfully when the conversation record is absent and writes nothing. A resumed session whose record was deleted meanwhile, from the shelf in a second tab or by a user deletion, loses the typed prompt in both places. Reachable with intact data. Step 3.
- H3 — `store_reply_awaiting_reveal`, `store_resolved_failure`, `record_send_attempt`, and `mark_turn_revealed` in `src/storage/conversation_store.ts` skip silently when the turn is not found. `execute_pending_turn` in `src/otis/conversation_turn.ts` treats the resolution as a completed store and a paid-for reply is discarded. `record_send_attempt` returns zero on a miss, so the send-attempt cap stops applying. Reachable with intact data. Step 3.
- H4 — `read_session_state` in `src/storage/session_state_store.ts` returns an empty object on an unparseable value. `update_current_session_state` writes the mutated substitute back, or removes the whole key when the substitute ends up empty. `save_turn_draft` narrows the state to the draft; `clear_turn_draft` deletes the whole key. Step 4.
- M1 — `read_person_information` in `src/storage/person_information_store.ts` returns `null` both for a missing record and for a record whose `content` field is missing. `initialize_meet_otis_step` in `src/pages/onboarding/meet_otis_step.ts` seeds an empty string over it. Step 2.
- M3 — `read_usage_records` in `src/storage/usage_records_store.ts` returns an empty list on an unparseable value, and `append_usage_record` writes it back holding one record. Step 6.
- L1 — `read_expert_world_ids` and `read_watch_time_by_world` in `src/storage/user_store.ts` substitute an empty container for a missing field, and `write_expert_world_membership` and `add_watch_time` write that container back over the field. Step 4.
- L2 — `update_notebook` in `src/storage/notebook_store.ts` reads in one transaction and writes in another. Two concurrent writes lose one page. Step 5.
- L3 — `load_custom_styles_for_current_user` is started with `void` in `src/main.ts`. A rejection leaves the cache empty and the shelf states that no saved styles exist. Step 5: once the read moves onto the seam, its failure reaches the halt installed in Step 1.
- Cross-user exposure — `read_conversations_for_user` and `count_conversations_for_user` in `src/storage/conversation_store.ts`, `read_categories_for_user` in `src/storage/conversation_category_store.ts`, and `read_custom_styles_for_user` in `src/storage/custom_style_store.ts` pass `user_id` bare to `getAll` or `count`. An `undefined` id returns every user's records. Steps 3 and 5.
- The Users page gap — the click handler in `src/pages/users_page.ts` awaits `delete_user` without a catch, so the error `assert_usable_user_id` raises reaches the console only. Step 5: once the deletion moves onto the seam, an unusable key raises a `Storage_failure` that reaches the halt installed in Step 1.
- M2 — the boot sweep `delete_unnamed_user_records` in `src/main.ts` deletes every unnamed user record while a second tab may be mid-onboarding with its pointer in sessionStorage. A lifecycle defect, not a storage defect. Not closed by this work. Recorded at the close as an `[OPEN]` roadmap item with the candidate fix: park the whole onboarding record per tab instead of only the pointer, so no unnamed record ever enters the shared roster and nothing needs sweeping.

### Already repaired, kept as behaviour

- `read_all_users` in `src/storage/user_store.ts` raises on an unparseable roster. `src/main.ts` calls `assert_user_records_readable` before the sweep and renders `render_storage_failure_notice` on failure.
- `assert_usable_user_id` in `src/storage/user_database_deletion.ts` refuses an unusable id before the database is opened.
- `run_write_transaction` and `run_multi_store_write_transaction` in `src/storage/indexed_db.ts` attach their handlers before the callback and abort the transaction when the callback throws.

The seam provides each of these by construction. The standalone guards go when their store moves.

## Decisions already made

These are settled with the user and are not open for any agent.

- The halt rule. Persisted data that cannot be read is an unexpected error with no automatic repair. A read that fails raises and names what could not be read. Nothing is written or deleted on that path. No migration, no repair, no fallback value. A silent fallback that keeps the application running is the defect.
- Absent is a value, unreadable is an error. A missing key or a missing record reads as `null` or as an empty list. An unparseable value, a record that fails its validator, or a key that cannot be used raises. Nothing else reaches a caller. No three-state result type.
- One unreadable record fails the whole read. A collection read returns every record validated, or raises. A partial result is a substitute and is forbidden.
- The halt is application-wide, mid-session as at boot. The seam reports the failure to a handler registered at boot and then throws. The handler replaces the application with the storage failure notice, which gains a mid-session variant of its text. A caller that catches the error cannot undo the halt, because the seam reported before it threw. The consequence is accepted: one unreadable record anywhere halts the application until the person repairs or removes it by hand.
- Usage records are inside the halt rule. The earlier decision to keep them outside is withdrawn. The usage store moves through the seam. `src/anthropic/record_model_usage.ts` keeps its end-to-end guard, so a recording failure stays quiet there while the ledger is never overwritten. The diagnostics log database `thinking_machines_log` stays outside: it is a separate database and not user data.
- Validators are hand-written, shallow, and constructing. Each `Stored_*` type gets one validator beside its interface, in its store module. The validator builds the typed value field by field from the building blocks in the seam, so a field added to the interface fails `tsc` inside the validator and the two cannot drift. Shallow means: required keys present with the right primitive or container type, optional keys absent or right, `Blob` fields checked with `instanceof`. Own nested types validate recursively (each turn inside a conversation). SDK types validate by container only: `messages` is an array, `conversation_opening` is an object, `usage` is an object, nothing deeper. No schema library.
- Validation runs on every read and on every write, inside the seam, with the same function.
- Keys are validated and never passed bare. A usable key is a non-empty string, or an array of usable keys for a compound key. An index query is always wrapped in `IDBKeyRange.only`, which fails closed on an unusable value. A key range is built only inside a named operation of the seam, never by a caller.
- Single-request operations are promise-based, each in its own transaction. Multi-step operations run in one transaction on a typed handle whose operations take continuations. The handle offers no promise-returning operation, so nothing can be awaited inside a transaction. Reason: an IndexedDB transaction commits the moment no request is pending. A promise-based handle would work until one `await` on anything that is not a storage request commits the transaction mid-sequence, with the requests before it landed and the requests after it failing. That is a partial write the seam cannot abort, and the rule would live in a person's head again.
- A write that may skip reports its outcome. The read-modify-write primitive returns `written`, `created`, `absent`, or `unchanged`. The change callback reports whether it changed the record. Each caller decides what a skip means at its site; the step sections below fix those decisions where they matter.
- The boundary is strict and checked. No module outside the seam names `localStorage`, `sessionStorage`, `indexedDB`, any `IDB*` type, `open_thinking_machines_database`, or an `as Stored_` cast. Raw-string entries (the API key, the cache and model settings, the pointers, the flags) go through trivial string operations of the seam. An allowlist names the modules that legitimately stay raw: `src/backup/` (enumerates storage at runtime by design), `src/diagnostics/` (the separate log database and the logging flag), `src/dev/` (the reset helper and the gallery). The check is a vitest test, written in Step 1 with the full current violation list as its allowlist and shrunk by every step.
- Restore validates before it overwrites. `restore_from_backup_file` in `src/backup/restore_backup.ts` runs every archived record and every archived JSON entry through the same validators after the store-set check and before the confirmation dialog, and refuses an archive that fails, the way it refuses a foreign store set. The validators throw a validation error that is not a storage failure; the seam wraps that error into the storage failure on a live read. A refused archive therefore never triggers the halt.
- The storage shape is frozen. No store, index, key path, key, or persisted field changes. The database version stays at one. The seam changes how storage is reached, not what is stored.
- Two seam modules, one per mechanism, under one folder.
- Deferred, recorded here so they are not raised again: branded key types (no defect of the wrong-kind-of-id class exists, and only the seam's signatures would change later); per-user roster keys (after the seam and the whole-read-fails rule the change buys nothing measurable); the diagnostics log through the seam.

## The seam

### Modules

New, under `src/storage/seam/`:

- `storage_failure.ts` — the error class `Storage_failure`, the registration of the halt handler, and the one function both seam modules call to report and then throw.
- `record_validation.ts` — the building blocks every validator is composed from: expect a string, a non-empty string, a boolean, a number, an array, an object, a `Blob`, and an optional variant of each; plus the validation error class they throw. Pure. Knows nothing about storage or the DOM.
- `local_storage_seam.ts` — JSON entries and string entries in localStorage and sessionStorage.
- `database_seam.ts` — the object stores: the single-request operations, the transaction handle, the read-modify-write primitive. Its transaction machinery is its own; it opens the database through the existing `open_thinking_machines_database`.

The schema definition (`onupgradeneeded`, the store and index names, the version constant) and the opener stay in `src/storage/indexed_db.ts`, single-sourced. That module stays on the boundary allowlist as the schema module. The two transaction helpers and `await_request` in it go in Step 5, once no store imports them.

Each store module keeps its `Stored_*` interface and gains its validator beside it. The seam takes validators as parameters and knows no domain type.

### The contract

The seam guarantees:

1. Every key that reaches the browser API is a usable key. An index query is always an `IDBKeyRange.only`. A range is built only inside the named prefix-delete operation, which the meetings store needs.
2. Every record that leaves the seam passed its validator. Every record that enters the seam passed its validator. A failure names the store or key and the field.
3. `null` and the empty list mean absent and nothing else.
4. In a multi-step transaction the handlers are attached before the callback runs, a throw inside the callback aborts the transaction, and every follow-up request is issued from a continuation.
5. The read-modify-write primitive performs get, change, and put inside one transaction and returns its outcome. With a `create` argument it builds the record on absence and reports `created`; without one it reports `absent` and writes nothing.
6. On any failure of guarantee 1 or 2 the seam calls the registered halt handler once, then throws `Storage_failure`. With no handler registered it only throws.
7. The seam never returns a substitute, never repairs, never retries, and never migrates.
8. An error the browser itself raises on a request or a transaction, such as a quota failure or a constraint violation, is not an unreadable-data failure: the stored data is intact and the transaction aborted, so nothing landed. The seam rejects with the browser's own error, does not wrap it, and does not halt. The caller sees a failed operation.
9. The single-request operations run on the same internal transaction runner as the handle, in `readonly` mode for the reads and the count and in `readwrite` mode for the rest. There is one abort machinery, not two.

### Operations

Local storage seam:

- Read a JSON entry: key, validator; returns the value or `null`.
- Write a JSON entry: key, value, validator.
- Mutate a JSON entry: key, validator, change; returns the outcome. The change may answer `remove`, so the session state's rule "remove the key when the last field goes" stays expressible.
- Remove an entry.
- Read, write, and remove a string entry, in localStorage and in sessionStorage.

Database seam, single request, each in its own transaction:

- Read one record by key.
- Read the records of one index key.
- Count the records of one index key.
- Put one record.
- Delete one record by key.
- Mutate one record: the read-modify-write primitive, with the optional `create`.

Database seam, the transaction handle, one readwrite transaction over named stores:

- Get by key, continuation with the record or `null`.
- Get by index key, continuation with the records.
- Get primary keys by index key, continuation with the keys.
- Count by index key, continuation with the count.
- Put.
- Delete by key.
- Delete every record whose compound key starts with a given prefix. Precondition, stated at the operation: every key component after the prefix is a string, because the upper bound of the range relies on an array sorting above every string.
- Mutate, continuation with the outcome.

All names are the Step 1 plan's to settle under the naming rule.

### The halt

- `src/main.ts` registers the handler before anything reads. The handler logs the error through the existing diagnostics path and renders `render_storage_failure_notice` on the application root: the boot wording when nothing has rendered yet, the mid-session wording otherwise. One render, not two: the existing `try`/`catch` around the boot reads keeps logging but no longer renders when the handler already did.
- The notice mounts on the application root. The diagnostics log overlay mounts on the body, so a tester can still export the log after a halt.
- Five catch sites outside the storage layer turn any error into status text today: one in `handle_send` in `src/pages/prompt_box.ts`, whose `try` covers `execute_pending_turn` only and not the `append_turn_to_conversation` call above it; three in `src/pages/onboarding/meet_otis_step.ts`; one in `src/pages/conversation_page.ts`. They stay as they are. When their catch runs, the halt has already happened, and the status text lands in a replaced root. Each step plan confirms this for the sites its store reaches and adds nothing to them.
- `render_storage_failure_notice` gains the mid-session wording: the application stopped at a storage operation that failed, nothing was written on that operation, and this cannot be repaired automatically. English, never translated.

### The boundary test

`tests/storage/seam_boundary.test.ts` loads every `src/**/*.ts` as raw text and asserts that no forbidden identifier and no `as Stored_` cast appears outside `src/storage/seam/` and outside the allowlist. The allowlist starts with every module that violates the rule today. Each step removes the modules it moved. At the close the allowlist holds `src/backup/`, `src/diagnostics/`, `src/dev/`, and the schema module if it stays in `src/storage/indexed_db.ts`. The Step 1 plan decides how the test enumerates the files without a new dependency.

## Steps

Each step runs the pipeline under "How this plan is used". Each step keeps `tsc` clean and its touched test files green. Tests are not a gate during restructuring (`documentation/roadmap_and_milestones.md`, Milestone discipline); the full suite runs once at the close, started by the user. Every step plan lists under "Deliberately not changed": the storage shape, the database version, `src/backup/` except in Step 6, `src/diagnostics/`, `src/dev/`, and every store not named in the step.

### Step 1 — The seam and its gates

Builds the four seam modules, the halt, and the boundary test. Moves nothing.

- `src/storage/seam/` with the modules and the contract above.
- `src/main.ts` registers the halt handler; `src/storage_failure_notice.ts` gains the mid-session wording.
- The boundary test with the full current allowlist, green.
- Tests for the local storage seam and the validation building blocks. Tests for the database seam depend on the open item under "Open"; the Step 1 plan follows whichever way it is decided.
- `src/storage/indexed_db.ts` is untouched in this step; the seam opens the database through its opener and holds its own transaction machinery. The old helpers go in Step 5.

Gate: `tsc` clean; the seam tests and the boundary test green.

### Step 2 — Person information

The smallest store, to prove the mechanics.

- `src/storage/person_information_store.ts`: the validator for `Stored_person_information`; `read_person_information` through the single-request read, returning `content` or `null`, where `null` now means absent only; `write_person_information` through put. The store's export signatures stay.
- `initialize_meet_otis_step` in `src/pages/onboarding/meet_otis_step.ts` is unchanged: its `null` check is now correct by construction.
- The allowlist loses this module.

Closes M1. Gate: `tsc` clean; the touched test files green.

### Step 3 — The conversation store

The hardest consumer and the only store holding findings reachable with intact data. The Step 3 plan is written against the handle designed in Step 1; if the handle cannot express this store, the handle is wrong and Step 1 is revisited before Step 3 proceeds.

- Validators for `Stored_conversation` and `Stored_turn`, shallow, with `conversation_opening` and `messages` validated by container only.
- Reads through the single-request operations. `read_conversations_for_user` and `count_conversations_for_user` receive their key validated and wrapped by the seam.
- `mutate_conversation` becomes the seam's mutate. Every exported mutation on this store that reports `absent`, and every mutation whose change callback does not find its turn, raises an error naming the conversation and the turn. This error is a logical absence, not a `Storage_failure`, and it does not halt: the existing catch in `src/pages/conversation_page.ts` renders it as a failed turn.
- H2: `handle_send` in `src/pages/prompt_box.ts` keeps the text area and the persisted draft when `append_turn_to_conversation` raises for an absent conversation, re-enables the send control, and writes one English line into its status line stating that the conversation no longer exists in storage and the text was kept. The draft is per user, so it survives into the next conversation.
- H3: `execute_pending_turn` in `src/otis/conversation_turn.ts` lets the raise from `record_send_attempt`, `store_reply_awaiting_reveal`, and `store_resolved_failure` propagate to the conversation page's catch. The turn shows as failed with the error's detail. The reply is lost and the message says so.
- `sort_conversation`, `move_conversations`, and `delete_conversation` are expressed on the handle: mutate continuations in sequence, then `delete_categories_left_empty` with count-by-index continuations and deletes, then the tool-result deletes by index keys. The emptied-category rule stays in this module as domain logic. `delete_tool_results_of_turns` takes the handle instead of the raw transaction; `src/storage/user_database_deletion.ts` keeps calling it and is adapted only as far as that signature requires, until Step 5 moves it.
- The allowlist loses this module.

Closes H2, H3, and two of the four cross-user read paths. Gate: `tsc` clean; the touched test files green.

### Step 4 — The user roster and the session state

The localStorage part.

- `src/storage/user_store.ts`: the validator for `Stored_user`, every field required as the interface declares; `read_all_users` through the JSON read with a per-element validator; `write_all_users`, `update_user_by_id`, `append_new_user`, `delete_user_record`, and `delete_unnamed_user_records` through the JSON mutate. `read_expert_world_ids` and `read_watch_time_by_world` lose the `??` on the field; the `?.` for "no current user" stays. `update_user_by_id` on an id that is not in the roster reports `unchanged` and its callers keep ignoring that, as today; that path is M2's and out of scope. The current-user pointer and the onboarding pointer go through the string operations. `assert_user_records_readable` stays as the boot check.
- `src/storage/session_state_store.ts`: the validator for `Stored_session_state`, four optional fields; `read_session_state` through the JSON read; `update_current_session_state` through the JSON mutate with the `remove` answer when the state is empty after the change.
- The allowlist loses both modules.

Closes H4 and L1. Gate: `tsc` clean; the touched test files green, including the initial-route tests.

### Step 5 — The remaining stores

One detailed plan; the plan orders the stores and may gate them one at a time.

- `src/storage/conversation_category_store.ts`: validator; index read through the seam; `rename_category` through mutate, raising on `absent` the way Step 3 does.
- `src/storage/custom_style_store.ts`: validator with `image_blob` as `instanceof Blob` and `settings` as an object; index read through the seam; put and delete through the seam.
- `src/storage/notebook_store.ts`: validator; `update_notebook` becomes one mutate with `create`, so the get and the put share one transaction. Closes L2.
- `src/storage/meeting_store.ts`: validators for `Stored_meeting` and `Stored_meeting_turn`; `mutate_meeting` becomes one mutate with `create`, the reference pattern generalised.
- `src/storage/tool_result_store.ts`: validator; `write_tool_results_for_turn` puts through the handle in one transaction; `read_tool_results_for_turns` through the index read, one call per turn or one handle transaction, the plan's choice.
- `src/storage/user_database_deletion.ts`: expressed on the handle: get by index for the conversations with their deletes and their tool-result deletes, get keys by index for the categories and the custom styles, delete by key for the notebook and the person information, delete by compound-key prefix for the meetings. `assert_usable_user_id` goes; the seam's key validation replaces it and a failure aborts the transaction with nothing written.
- `src/storage/technical_config_storage.ts`: every entry through the string operations. The validate-and-fall-back reads for the model and the effort stay exactly as they are: these entries are per-install settings with a legitimate default, and the fallback is never written back.
- `src/storage/indexed_db.ts`: `run_write_transaction`, `run_multi_store_write_transaction`, and `await_request` go once no store imports them; the schema and the opener stay.
- The allowlist loses every module above.

Closes L2, the other two cross-user read paths, and moves the L3 read. Gate: `tsc` clean; the touched test files green.

### Step 6 — Usage records and restore validation

- `src/storage/usage_records_store.ts`: the validator for `Usage_record`, `usage` by container only; `read_usage_records` through the JSON read; `append_usage_record` through the JSON mutate with `create`. `src/anthropic/record_model_usage.ts` is unchanged. Closes M3.
- `src/backup/restore_backup.ts`: after `assert_store_sets_match` and before `confirm_overwrite`, every archived record of every store runs through that store's validator, and every archived JSON localStorage entry runs through its validator, the session-state entries matched by prefix. A failure is refused in the same class as the store-set mismatch and shown in the restore status line, in English. The string entries are not validated; their reads fall back by design. The validators are imported from the store modules; the direction backup to storage already exists.
- The allowlist loses the usage module. `src/backup/` stays on it.

Gate: `tsc` clean; the touched test files green.

### Step 7 — Close

The session model, not an agent, unless it delegates a docs draft.

- The boundary test passes with the closing allowlist.
- `documentation/platform/data_and_storage.md`: the paragraph on the transaction helpers under IndexedDB becomes a section on the seam (the modules, the contract, the halt, the boundary test); "Unreadable stored data" now covers the usage records, the mid-session halt, and the restore refusal.
- `documentation/platform/technology.md`, Testing: the boundary test, and the harness if the open item adds one.
- `documentation/Otis_Manual.md`: the user decides whether the halt notice and the restore refusal get a sentence.
- `documentation/roadmap_and_milestones.md`: the `[OPEN]` item for M2 with its candidate fix.
- The checklist under "What done means", verified against the code.
- The full suite and the production build, started by the user.
- `Status.md`.

## Constraints for every agent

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

## What done means

- The boundary test passes with the closing allowlist: no `localStorage`, `sessionStorage`, `indexedDB`, `IDB*`, `open_thinking_machines_database`, or `as Stored_` outside `src/storage/seam/`, `src/backup/`, `src/diagnostics/`, `src/dev/`, and `src/storage/indexed_db.ts`.
- Every `Stored_*` type has one constructing validator beside its interface, used on every read and every write of that type.
- H2, H3, H4, M1, M3, L1, L2, L3, the cross-user exposure, and the Users page gap are closed in the code. M2 is recorded as an `[OPEN]` roadmap item.
- Restore refuses an archive whose records fail the validators, before the confirmation dialog.
- `tsc` clean, the production build green, the full suite green.
- The rules of the storage layer are stated once, in the seam, and a reviewer reads them there. No browser experiment is needed to know what a query does.

## The IndexedDB test harness

The test environment is jsdom and has no IndexedDB of its own. `fake-indexeddb` is installed as a dev dependency, decided with the user. The seam tests import it per test file (`fake-indexeddb/auto` at the top of the file), never through a global setup, so every existing test keeps its environment. The database seam is tested against it: keys fail closed, records raise, a callback throw aborts with nothing written, the mutate outcomes, the continuation sequence inside one transaction. Store modules moved in later steps may test against it too where a round-trip is the clearest assertion.

## Open

Nothing. Every decision is settled above.
