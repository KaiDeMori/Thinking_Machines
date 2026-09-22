# Storage seam, Step 1 — the seam and its gates

Step 1 builds the four seam modules under `src/storage/seam/`, the application-wide halt, and the boundary test that keeps raw storage access from spreading. Nothing moves: every store keeps the raw access it has today, `src/storage/indexed_db.ts` is untouched, and the seam is exercised only by its own tests. The step delivers the mechanism; the later steps put stores on it.

Register: plain, precise engineering English. No line numbers anywhere in this plan; refer to files, functions, sections, and concepts by name.

## Decisions already made

### From `Tasks/storage_seam.md` — binding, not open to this plan or its reviewer

- The halt rule. A read that fails raises and names what could not be read. Nothing is written or deleted on that path. No migration, no repair, no fallback value.
- Absent is a value, unreadable is an error. A missing key or record reads as `null` or as an empty list. An unparseable value, a record failing its validator, or an unusable key raises. No three-state result type.
- One unreadable record fails the whole read. A collection read returns every record validated, or raises.
- The halt is application-wide, mid-session as at boot. The seam reports to a handler registered at boot and then throws. A caller that catches the error cannot undo the halt.
- Validators are hand-written, shallow, and constructing. They live beside their `Stored_*` interface in the store module. The seam takes them as parameters and knows no domain type.
- Validation runs on every read and on every write, inside the seam, with the same function.
- Keys are validated and never passed bare. A usable key is a non-empty string, or an array of usable keys. An index query is always wrapped in `IDBKeyRange.only`. A key range is built only inside a named operation of the seam.
- Single-request operations are promise-based, each in its own transaction. Multi-step operations run in one transaction on a typed handle whose operations take continuations and never return promises.
- A write that may skip reports its outcome: `written`, `created`, `absent`, `unchanged`. The change callback reports whether it changed the record.
- The boundary is strict and checked by a vitest test, written in this step with the full current violation list as its allowlist.
- The storage shape is frozen. No store, index, key path, key, or persisted field changes. The database version stays at one.
- Two seam modules, one per mechanism, under one folder, beside the error module and the validation module.
- The test harness is `fake-indexeddb`, imported as `fake-indexeddb/auto` at the top of each database-seam test file and never through a global setup.

### Chosen by this plan — open to the reviewer

Each of these is mine, not the master plan's.

1. The schema stays in `src/storage/indexed_db.ts` for this step, and the seam does not duplicate the `onupgradeneeded` body. The seam's own opener, `open_storage_database` in `database_seam.ts`, delegates to `open_thinking_machines_database`. Reason: two copies of a schema body are two definitions of the frozen storage shape, `tsc` cannot compare them, and a drift between them is exactly the invisible-rule class this work removes. The transaction machinery is genuinely new code rather than a copy — it wraps continuations, validates, and propagates failures — so the master plan's "own copies of the opener and the helpers" is honoured in substance for the helpers and deliberately not for the schema. `src/storage/indexed_db.ts` keeps its place on the boundary allowlist as the schema module, which the master plan's closing allowlist already permits.
2. The halt handler lives in a new module `src/storage_failure_halt.ts`, not inline in `src/main.ts`. Reason: `src/main.ts` is a side-effect entry module and cannot be unit tested; the boot-versus-mid-session decision and the one-render rule are behaviour that has to be asserted. The module follows the `install_*` convention `src/main.ts` already uses for `install_uncaught_error_logging` and `install_log_export_hotkey`.
3. The halt handler distinguishes boot from mid-session by asking the application root whether it has child nodes, rather than by a flag `src/main.ts` sets. Reason: the DOM already holds the answer, and a flag would be a second source of truth that `src/main.ts` has to keep correct.
4. `render_storage_failure_notice` gains a third parameter with the default `"boot"`, rather than a second exported function. Reason: the existing name and its two existing arguments stay exactly as they are, and the two wordings sit next to each other in one function.
5. The building blocks gain two combinators, `expectation_allowing_absence` and `expectation_allowing_null`, beside the seven expectations and their seven optional variants. Reason: `Stored_user` declares seven fields as `string | null` and `Stored_turn.message_id` as `string | null | undefined`; without a null-admitting block the Step 4 validators cannot be composed from the blocks at all. The combinators compose, so the three shapes need no third family of names.
6. A `remove` answer from the JSON entry mutate reports the outcome `written`. Reason: the four outcomes are fixed by the master plan and the stored state did change; no current caller inspects the outcome of a removing mutate.
7. The JSON entry operations are localStorage-only; only the string operations take a storage area. Reason: no JSON entry lives in sessionStorage today, and the only sessionStorage entry is the onboarding pointer, which is a string.
8. One `remove_entry` operation serves both the JSON entries and the string entries. Reason: removal does not read the entry, so it cannot care what the entry held.
9. Operations take one object parameter rather than positional arguments, matching `build_pending_turn_record` in `src/storage/conversation_store.ts` and `log_model_request` in `src/diagnostics/file_log.ts`.
10. The boundary test enumerates the source files with `node:fs`, not with `import.meta.glob`. Reason below, under the boundary test.
11. The boundary test skips whole-line comments before matching. Reason and consequence below, under the boundary test.
12. On a write the seam validates the record and stores the caller's record unchanged; on a read it returns the validator's constructed value. Reason: a constructing validator that forgets a field would silently reshape stored data on every write, and the validator's job on a write is to refuse, not to rewrite.
13. `store_name` is a plain `string` parameter. Reason: typing it as a union of the schema's store names would couple the seam to the schema module it is meant to be independent of.
14. The handle's `mutate_record` requires its outcome continuation. Reason: an unexamined skip is the defect class this work removes.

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

- `src/storage/seam/storage_failure.ts` — the `Storage_failure` class, the halt-handler registration, and the report-then-throw function.
- `src/storage/seam/record_validation.ts` — the validation error class, the expectation blocks, the two combinators, and the validator type. Pure.
- `src/storage/seam/local_storage_seam.ts` — the JSON entry operations and the string entry operations.
- `src/storage/seam/database_seam.ts` — the single-request operations, the transaction handle, and the read-modify-write primitive.
- `src/storage_failure_halt.ts` — the halt handler: log, render, remember that it rendered.
- `tests/storage/seam/record_validation.test.ts`
- `tests/storage/seam/storage_failure.test.ts`
- `tests/storage/seam/local_storage_seam.test.ts`
- `tests/storage/seam/database_seam.test.ts`
- `tests/storage_failure_halt.test.ts`
- `tests/storage/seam_boundary.test.ts`

Changed files:

- `src/main.ts` — registers the halt before anything reads; the existing catch no longer renders a second notice.
- `src/storage_failure_notice.ts` — the mid-session wording.

Deliberately not changed:

- The storage shape: no store, index, key path, key, or persisted field. The database version constant in `src/storage/indexed_db.ts` stays at one.
- `src/storage/indexed_db.ts` — untouched. It keeps the schema, the opener, `run_write_transaction`, `run_multi_store_write_transaction`, and `await_request`, and every store keeps importing them.
- Every store module: `conversation_store.ts`, `conversation_category_store.ts`, `custom_style_store.ts`, `meeting_store.ts`, `notebook_store.ts`, `person_information_store.ts`, `session_state_store.ts`, `technical_config_storage.ts`, `tool_result_store.ts`, `usage_records_store.ts`, `user_database_deletion.ts`, `user_deletion.ts`, `user_store.ts`. No validator is written in this step.
- `src/backup/` — `persistence_sweep.ts`, `backup_archive.ts`, `restore_backup.ts`. Step 6 touches `restore_backup.ts`.
- `src/diagnostics/` — the separate log database and the logging flag stay raw.
- `src/dev/` — the reset helper, the dump helpers, and the gallery stay raw.
- The five catch sites named under "The halt" in the master plan: `handle_send` in `src/pages/prompt_box.ts`, the three in `src/pages/onboarding/meet_otis_step.ts`, and the one in `resume_unfinished_turn` in `src/pages/conversation_page.ts`. Confirmed below.
- `package.json` — `fake-indexeddb` is already a dev dependency at `^6.2.5`. No install is needed and no agent installs anything.
- `vite.config.ts`, `tsconfig.json` — the `@src` alias, `jsdom`, `globals: true`, `include: ["tests/**/*.test.ts"]`, `setupFiles: ["tests/setup.ts"]`, and `pool: "threads"` all stay as they are. Nothing in either file blocks the new tests.
- `documentation/` — see Documentation.
- `Status.md` and `documentation/roadmap_and_milestones.md` — the session model's, never an agent's.

### `src/storage/seam/record_validation.ts`

Pure: it imports nothing, touches no storage, and touches no DOM. The `Blob` check is `instanceof Blob`, which jsdom provides.

```ts
export class Record_validation_error extends Error {
  readonly field_path: string;
  constructor(parts: { field_path: string; detail: string });
}
```

`name` is set to `"Record_validation_error"`. The message reads `The field "<field_path>" <detail>.`, for example `The field "turns[0].turn_id" is not a string (received number).` The class carries `field_path` separately so the seam can name the field beside the location without parsing the message.

```ts
export type Field_expectation<Value_type> = (value: unknown, field_path: string) => Value_type;

export type Record_validator<Record_type> = (value: unknown, field_path_prefix?: string) => Record_type;
```

A validator takes the prefix so a nested type can name its own position: the conversation validator calls the turn validator with `` `turns[${index}]` ``. The seam always calls a validator with one argument, so the prefix defaults to the empty string in each validator.

```ts
export function join_field_path(field_path_prefix: string, field_name: string): string;
```

Returns `field_name` when the prefix is empty, otherwise `` `${field_path_prefix}.${field_name}` ``.

The seven expectations, each constructing and each raising `Record_validation_error` on a mismatch:

```ts
export function expect_string(value: unknown, field_path: string): string;
export function expect_non_empty_string(value: unknown, field_path: string): string;
export function expect_boolean(value: unknown, field_path: string): boolean;
export function expect_number(value: unknown, field_path: string): number;
export function expect_array(value: unknown, field_path: string): unknown[];
export function expect_object(value: unknown, field_path: string): Record<string, unknown>;
export function expect_blob(value: unknown, field_path: string): Blob;
```

- `expect_string` accepts `typeof value === "string"` only. `null` and `undefined` are rejected.
- `expect_non_empty_string` additionally rejects the empty string.
- `expect_number` rejects `NaN` as well as every non-number, because a `NaN` in `watch_time_by_world` is a degraded value, not a number.
- `expect_array` accepts an array and returns it as `unknown[]`; the element type is the calling validator's business.
- `expect_object` rejects `null` and rejects an array, and returns the value as `Record<string, unknown>`.
- `expect_blob` accepts `value instanceof Blob` only.

The two combinators:

```ts
export function expectation_allowing_absence<Value_type>(
  expect_value: Field_expectation<Value_type>,
): Field_expectation<Value_type | undefined>;

export function expectation_allowing_null<Value_type>(
  expect_value: Field_expectation<Value_type>,
): Field_expectation<Value_type | null>;
```

`expectation_allowing_absence` returns `undefined` for `undefined` and delegates otherwise. `expectation_allowing_null` returns `null` for `null` and delegates otherwise. They compose, so `string | null | undefined` is `expectation_allowing_absence(expectation_allowing_null(expect_string))`.

The seven optional variants, each a one-line delegation to `expectation_allowing_absence`:

```ts
export function expect_optional_string(value: unknown, field_path: string): string | undefined;
export function expect_optional_non_empty_string(value: unknown, field_path: string): string | undefined;
export function expect_optional_boolean(value: unknown, field_path: string): boolean | undefined;
export function expect_optional_number(value: unknown, field_path: string): number | undefined;
export function expect_optional_array(value: unknown, field_path: string): unknown[] | undefined;
export function expect_optional_object(value: unknown, field_path: string): Record<string, unknown> | undefined;
export function expect_optional_blob(value: unknown, field_path: string): Blob | undefined;
```

How a failure names its location: the validator names the field, the seam names the store or the key. `Record_validation_error` carries only `field_path`; the seam catches it and builds the full sentence. This keeps the module pure and lets Step 6 run the same validators over an archive, where there is no store and no key and the refusal is a validation error rather than a storage failure.

Comments in this file: none. Every rule here is visible in the code.

### `src/storage/seam/storage_failure.ts`

```ts
export class Storage_failure extends Error {
  readonly location: string;
  constructor(parts: { location: string; detail: string; cause?: unknown });
}
```

`name` is set to `"Storage_failure"`. The message follows `unreadable_user_records_error` in `src/storage/user_store.ts`, which is the wording already proven at boot: `Stored data at <location> could not be read: <detail>. Nothing was written or deleted on this operation. The stored value has to be repaired or removed by hand.` The `cause` is passed to `Error`'s options so the original `DOMException` or `Record_validation_error` survives for the log.

```ts
export type Storage_failure_handler = (failure: Storage_failure) => void;

export function register_storage_failure_handler(handle_failure: Storage_failure_handler): void;
export function clear_storage_failure_handler(): void;
export function report_storage_failure(parts: { location: string; detail: string; cause?: unknown }): never;
```

- `register_storage_failure_handler` stores the handler in a module-level variable; a second registration replaces the first.
- `clear_storage_failure_handler` removes it. It exists for the tests that assert the no-handler behaviour and for a test's own teardown.
- `report_storage_failure` builds the `Storage_failure`, calls the registered handler exactly once with it, and then throws it. Its return type is `never`, so a caller can write `return report_storage_failure(...)` and `tsc` knows the branch ends.
- The handler call is wrapped in a `try`/`catch` whose `catch` writes the handler's own error to `console.error` and continues to the throw. A comment states why: a failing halt handler must not replace the storage failure with its own error, or the caller would see the wrong cause and the log would lose the real one.

The module has no import and no DOM access, so a seam module can be imported in a test without pulling in the application.

### `src/storage/seam/local_storage_seam.ts`

```ts
export type Browser_storage_area = "local_storage" | "session_storage";
export type Entry_change_answer = "changed" | "unchanged" | "remove";
```

The area values are spelled `"local_storage"` and `"session_storage"` so that no caller of the seam has to write a forbidden identifier to name an area.

`Mutation_outcome` is declared in `database_seam.ts` and imported here with `import type`, so the import is erased and this module has no runtime dependency on the database seam.

```ts
export function read_JSON_entry<Value_type>(parts: {
  key: string;
  validate: Record_validator<Value_type>;
}): Value_type | null;

export function write_JSON_entry<Value_type>(parts: {
  key: string;
  value: Value_type;
  validate: Record_validator<Value_type>;
}): void;

export function mutate_JSON_entry<Value_type>(parts: {
  key: string;
  validate: Record_validator<Value_type>;
  create?: () => Value_type;
  change: (value: Value_type) => Entry_change_answer;
}): Mutation_outcome;

export function read_string_entry(parts: { area: Browser_storage_area; key: string }): string | null;
export function write_string_entry(parts: { area: Browser_storage_area; key: string; value: string }): void;
export function remove_entry(parts: { area: Browser_storage_area; key: string }): void;
```

Behaviour:

- Every operation first checks that `key` is a non-empty string and reports a storage failure if it is not.
- `read_JSON_entry` returns `null` when `getItem` returns `null`. Otherwise it parses; a `SyntaxError` from `JSON.parse` and a `Record_validation_error` from the validator both become a `Storage_failure` through `report_storage_failure`. It returns the validator's constructed value.
- `write_JSON_entry` runs the validator on the value and then writes `JSON.stringify(parts.value)` — the caller's value, not the validator's result.
- `mutate_JSON_entry` reads the entry through the same path as `read_JSON_entry`. On a present value it runs `change` on the constructed value: `"changed"` re-validates and writes, returning `written`; `"unchanged"` writes nothing, returning `unchanged`; `"remove"` removes the key, returning `written`. On an absent entry with `create` it builds the value, runs `change` on it, validates, writes it, and returns `created` whatever the change answered, because a record just created has to land. On an absent entry without `create` it writes nothing and returns `absent`.
- `read_string_entry`, `write_string_entry`, and `remove_entry` select `window.localStorage` or `window.sessionStorage` from the area. They do not parse and cannot fail on content; a string entry has no readable-or-not distinction.

The location in a failure is `` `the storage entry "${key}"` ``, and for a validation failure the field is appended: `` `the storage entry "${key}", field "${field_path}"` ``.

Comments in this file: none. Nothing here depends on a rule that is invisible in the code.

### `src/storage/seam/database_seam.ts`

```ts
export type Storage_key = string | readonly Storage_key[];
export type Mutation_outcome = "written" | "created" | "absent" | "unchanged";
export type Record_change_answer = "changed" | "unchanged";
```

`Record_change_answer` has no `remove`: the database mutate is a read-modify-write, and a deletion is `delete_record`.

#### Keys

An internal `assert_usable_storage_key(key: unknown, location: string): asserts key is Storage_key` accepts a non-empty string, or a non-empty array every element of which is itself usable, and reports a storage failure for anything else — `undefined`, `null`, a number, an object, the empty string, the empty array. The check runs before the database is opened wherever the key is known that early, exactly as `assert_usable_user_id` in `src/storage/user_database_deletion.ts` does today, so an unusable key fails with nothing queued and nothing written.

Every index query is built as `IDBKeyRange.only(index_key)` after that check. Two layers guard the same hole: the check raises a readable `Storage_failure` naming the store, the index, and the value, and the `only` wrapper means that even a value that slipped past cannot degrade into a match-everything query. A comment at the wrapper states the rule that is otherwise invisible: `IDBIndex.getAll` treats an absent query as "every record in the index", while `IDBObjectStore.delete` with the same value throws, so an index query is never handed a bare value.

The compound-key prefix delete builds `IDBKeyRange.bound(key_prefix, [...key_prefix, []])`, generalising the range in `delete_user_database_records` in `src/storage/user_database_deletion.ts`. The ordering reason, which the implementer's comment states: IndexedDB compares array keys element by element; an array sorts after every string; and a shorter array sorts before every array that extends it. The lower bound is therefore below every key that begins with the prefix, and the upper bound, whose extra element is the empty array, is above every such key whose remaining elements are strings and below every key with a larger first element. The `meetings` store's key `[user_id, meeting_kind]` is the case this exists for. Precondition, stated in the operation's comment: every key component after the prefix must be a string, because an empty array sorts below a non-empty array, so a component that is itself an array would fall outside the upper bound. Every compound key in the schema meets the precondition today.

#### The opener

```ts
function open_storage_database(): Promise<IDBDatabase>;
```

Delegates to `open_thinking_machines_database` from `../indexed_db`, which keeps the schema single-sourced for this step. Every operation opens the database, does its work, and closes it in a `finally`, exactly as every store does today. No connection is cached.

#### The internal transaction runner

One internal function runs every transaction the seam opens: it takes the store names, the mode (`readonly` or `readwrite`), and an `operate` callback receiving the handle, and it owns everything described under "Handler order, abort, and failure propagation". The exported `run_storage_transaction` is that runner in `readwrite` mode. Every single-request operation below is written as one call to the runner with a one-store handle, `readonly` for the reads and the count and `readwrite` for the rest, so the validate-before-put ordering, the abort-once rule, and the failure propagation exist once. No single-request operation opens a transaction of its own.

#### Single-request operations

Each runs in its own transaction through the runner.

```ts
export async function read_record<Record_type>(parts: {
  store_name: string;
  key: Storage_key;
  validate: Record_validator<Record_type>;
}): Promise<Record_type | null>;

export async function read_records_by_index_key<Record_type>(parts: {
  store_name: string;
  index_name: string;
  index_key: Storage_key;
  validate: Record_validator<Record_type>;
}): Promise<Record_type[]>;

export async function count_records_by_index_key(parts: {
  store_name: string;
  index_name: string;
  index_key: Storage_key;
}): Promise<number>;

export async function put_record<Record_type>(parts: {
  store_name: string;
  record: Record_type;
  validate: Record_validator<Record_type>;
}): Promise<void>;

export async function delete_record(parts: { store_name: string; key: Storage_key }): Promise<void>;

export async function mutate_record<Record_type>(parts: {
  store_name: string;
  key: Storage_key;
  validate: Record_validator<Record_type>;
  create?: () => Record_type;
  change: (record: Record_type) => Record_change_answer;
}): Promise<Mutation_outcome>;
```

- `read_record` returns `null` when the request result is `undefined`, and the validator's constructed value otherwise.
- `read_records_by_index_key` validates every element and returns the constructed array. One element that fails fails the whole read; a partial result is never returned.
- `put_record` validates and then puts the caller's record.
- `delete_record` validates the key and deletes. A missing key is not an error, because `IDBObjectStore.delete` resolves on one and absence is a value.
- `mutate_record` performs get, change, and put inside one `readwrite` transaction, resolving on the transaction rather than on the put, and returns the outcome under the same rules as `mutate_JSON_entry` minus the `remove` answer.

#### The transaction handle

```ts
export interface Storage_transaction_handle {
  get_record<Record_type>(parts: {
    store_name: string;
    key: Storage_key;
    validate: Record_validator<Record_type>;
    receive_record: (record: Record_type | null) => void;
  }): void;

  get_records_by_index_key<Record_type>(parts: {
    store_name: string;
    index_name: string;
    index_key: Storage_key;
    validate: Record_validator<Record_type>;
    receive_records: (records: Record_type[]) => void;
  }): void;

  get_primary_keys_by_index_key(parts: {
    store_name: string;
    index_name: string;
    index_key: Storage_key;
    receive_keys: (keys: Storage_key[]) => void;
  }): void;

  count_records_by_index_key(parts: {
    store_name: string;
    index_name: string;
    index_key: Storage_key;
    receive_count: (count: number) => void;
  }): void;

  put_record<Record_type>(parts: {
    store_name: string;
    record: Record_type;
    validate: Record_validator<Record_type>;
  }): void;

  delete_record(parts: { store_name: string; key: Storage_key }): void;

  delete_records_with_key_prefix(parts: { store_name: string; key_prefix: readonly Storage_key[] }): void;

  mutate_record<Record_type>(parts: {
    store_name: string;
    key: Storage_key;
    validate: Record_validator<Record_type>;
    create?: () => Record_type;
    change: (record: Record_type) => Record_change_answer;
    receive_outcome: (outcome: Mutation_outcome) => void;
  }): void;
}
```

No method returns a promise, so nothing inside a transaction can be awaited. The keys handed to `receive_keys` are validated as usable keys on the way out, so a key the seam cannot represent raises rather than reaching a later `delete_record` as an opaque value.

```ts
export async function run_storage_transaction(parts: {
  store_names: readonly string[];
  operate: (handle: Storage_transaction_handle) => void;
}): Promise<void>;
```

Opens the database, opens one `readwrite` transaction over `store_names`, and closes the database in a `finally`.

#### Handler order, abort, and failure propagation

The promise executor does this, in this order:

1. Create the transaction.
2. Attach `oncomplete`, `onerror`, and `onabort` — before `operate` runs, as `run_write_transaction` in `src/storage/indexed_db.ts` already does, because a throw part way through otherwise leaves the requests already queued to commit on their own while the caller sees only a rejected promise.
3. Call `operate(handle)` inside a `try`. A synchronous throw is caught, recorded as the pending failure, aborts the transaction, and rejects.

A module-level-free, per-transaction `pending_failure` variable carries the real error:

- Every continuation the handle invokes — `receive_record`, `receive_records`, `receive_keys`, `receive_count`, `receive_outcome` — is invoked through one internal wrapper. The wrapper runs the continuation in a `try`; on a throw it records the error in `pending_failure`, calls `transaction.abort()` once, and returns.
- Validation happens inside the seam's own `onsuccess` handler, before the continuation is called, and inside the same wrapper. A `Record_validation_error` there goes through `report_storage_failure`, which calls the halt handler once and throws a `Storage_failure`; the wrapper catches that, records it, and aborts.
- `onabort` and `onerror` reject with `pending_failure` when one was recorded, and with `transaction.error` otherwise. This is what makes the outer promise reject with the `Storage_failure` that named the record, not with the transaction's abort error.
- The abort is issued only when `pending_failure` was not already set, so a second failing continuation cannot call `abort` on an already aborting transaction.

Because the abort rolls back everything the transaction had done, nothing written earlier in that transaction lands. That is the guarantee the tests assert.

Errors the browser raises on its own, on a request or on the transaction, are a separate class: a quota failure, a constraint violation, a blocked open. They are not unreadable data. The transaction aborts on them, so nothing lands, and the runner rejects with the browser's own error from `transaction.error` or `request.error`, unwrapped. It does not call `report_storage_failure` and does not halt. This is guarantee 8 of the master plan's contract. A request's `onerror` is therefore left to bubble to the transaction, as `run_write_transaction` in `src/storage/indexed_db.ts` relies on today, and no handler is attached per request except `onsuccess`.

A comment in `run_storage_transaction` states the auto-commit rule: an IndexedDB transaction commits the moment no request is pending, so every follow-up request is issued from a continuation and the handle offers nothing that could be awaited.

### `src/storage_failure_halt.ts`

```ts
export function install_storage_failure_halt(application_root: HTMLElement): void;
export function storage_failure_notice_was_rendered(): boolean;
```

`install_storage_failure_halt` sets the module's rendered flag back to `false` and registers a handler that:

1. Writes the failure to `console.error`, matching what the existing boot catch in `src/main.ts` does.
2. Logs it through the existing diagnostics path: `log_uncaught_error` from `src/diagnostics/file_log.ts` with the source `"storage_failure"` and the detail from `describe_thrown_value` in `src/diagnostics/uncaught_error_logging.ts`. Both transports are already off under the test runner, so the tests need no stubbing.
3. Chooses the wording: `application_root.hasChildNodes()` is false when nothing has rendered yet, which is the boot case; true otherwise, which is the mid-session case.
4. Calls `render_storage_failure_notice` with the failure's message and the chosen phase, and sets the rendered flag.

Resetting the flag inside `install_storage_failure_halt` is what lets a test install the halt per case without module reloading.

The diagnostics log overlay mounts on the body, not on the application root (`src/diagnostics/log_export_overlay.ts`, `documentation/platform/technology.md`, Diagnostics log), so a tester can still export the log after the notice has replaced the root. Nothing in this step changes that.

### `src/storage_failure_notice.ts`

```ts
export type Storage_failure_phase = "boot" | "mid_session";

export function render_storage_failure_notice(
  mount_point: HTMLElement,
  detail: string,
  phase: Storage_failure_phase = "boot",
): void;
```

The heading stays `"Stored data could not be read"` for both phases. The explanation paragraph is chosen by the phase:

- boot, unchanged: `"The application stopped before it did anything, so nothing stored has been changed or deleted. This cannot be repaired automatically."`
- mid-session, new: `"The application stopped at a storage operation that failed, so nothing was written or deleted on that operation. This cannot be repaired automatically."`

The `pre` block with the detail follows in both cases. English in both cases, never translated, for the reason the file's existing doc comment already gives.

### `src/main.ts`

Three changes, no others.

1. A new import of `install_storage_failure_halt` and `storage_failure_notice_was_rendered` from `./storage_failure_halt`, beside the existing `render_storage_failure_notice` import.
2. Directly after `const application_root = document.getElementById("app");` and before the `try` block: install the halt when the root exists. This is before `assert_user_records_readable()` and therefore before anything reads through the seam. The calls above it (`install_otis_console`, `install_otis_log_console_control`, `install_uncaught_error_logging`, `install_submit_shortcuts`, `install_log_export_hotkey`, `install_model_selection_hotkey`, `register_bundled_fonts`) only register listeners or read the logging flag through `src/diagnostics/otis_log.ts`. `install_model_selection_hotkey` in `src/model_selection_hotkey.ts` imports `src/storage/technical_config_storage.ts` but reaches it only from its keydown listener, on a later keypress. Nothing before the registration reads through the seam synchronously, so no `Storage_failure` can be raised before a handler exists.
3. The existing `catch` keeps `console.error(caught_error)` and renders only when `storage_failure_notice_was_rendered()` is false. The master plan's rule is one render, not two: when the handler already rendered, the catch logs and stops. The `console.error` therefore runs twice for a failure that went through the handler; that is the master plan's "keeps logging but no longer renders" and is accepted.

`void load_custom_styles_for_current_user()` stays exactly as it is. L3's visibility is closed by the mechanism this step installs, but only takes effect in Step 5, when `read_custom_styles_for_user` in `src/storage/custom_style_store.ts` moves onto the seam and its failure reaches the handler. See Risks and open points.

### The five catch sites

Confirmed against the code, unchanged by this step, and unreachable as a way to undo the halt because the seam reports before it throws:

- `handle_send` in `src/pages/prompt_box.ts` — its `try` wraps `execute_pending_turn` only; the `await append_turn_to_conversation(...)` above it is outside the `try`, so a throw there rejects the promise the click listener discards with `void`. Either way the halt has already happened.
- Three in `src/pages/onboarding/meet_otis_step.ts`: the initial-load `catch` that sets `initial_status_text`, the `catch` in `submit_new_turn` that pops the turn and writes the status line, and the `catch` in the reply path that writes `text.conversation.thinking_interrupted` plus the message.
- One in `resume_unfinished_turn`, nested inside `initialize_conversation_page` in `src/pages/conversation_page.ts`, around its `execute_pending_turn` call; it renders the waiting area as `failed` with the detail.

In every case the status text lands in a root the handler has already replaced.

### The boundary test — `tests/storage/seam_boundary.test.ts`

#### How the files are enumerated

With `node:fs`, not with `import.meta.glob`. Nothing in `vite.config.ts` prevents `import.meta.glob` with `query: "?raw", eager: true` under Vitest, and it would work; `node:fs` is chosen because it needs no bundler transform of the whole source tree on every run, because it yields real repository-relative paths that read identically in the allowlist and in a failure message, and because `vite.config.ts` already uses `readdirSync(lab_directory, { recursive: true })` for `lab_inputs`, so the pattern has precedent in this repository. `@types/node` is a dev dependency and `"node"` is in `tsconfig.json`'s `types`, so `node:fs` typechecks in a test file.

The root is derived from the test file's own URL rather than from the working directory: `fileURLToPath(new URL("../../src", import.meta.url))`. The walk is `readdirSync(source_root, { recursive: true })`, filtered to entries ending in `.ts`, each read with `readFileSync(..., "utf8")`. Paths are normalised to forward slashes and prefixed with `src/`, so an entry reads `src/storage/conversation_store.ts` on every platform.

#### The forbidden patterns

```ts
const forbidden_patterns: ReadonlyArray<{ name: string; pattern: RegExp }> = [
  { name: "localStorage", pattern: /\blocalStorage\b/ },
  { name: "sessionStorage", pattern: /\bsessionStorage\b/ },
  { name: "indexedDB", pattern: /\bindexedDB\b/ },
  { name: "an IDB type name", pattern: /\bIDB[A-Z]\w*/ },
  { name: "open_thinking_machines_database", pattern: /\bopen_thinking_machines_database\b/ },
  { name: "a Stored_ cast", pattern: /\bas\s+Stored_/ },
];
```

Matching is line by line, and a line whose trimmed text starts with `//`, `*`, or `/*` is skipped. The rule the test enforces is that no module outside the seam *reaches* the browser storage API; prose that names the API is not a violation. Two files match only on comment lines today and are therefore not on the allowlist: `src/anthropic/record_model_usage.ts`, whose comment above the guard mentions a full localStorage quota, and `src/backup/restore_backup.ts`, whose file doc comment describes the restore order. Without the comment rule both would have to be allowlisted, and `src/anthropic/record_model_usage.ts` would stay on it for good, which contradicts the master plan's closing allowlist of `src/backup/`, `src/diagnostics/`, `src/dev/`, and the schema module. The rule's limit is that a trailing comment on a code line is still scanned; that is deliberate and conservative, and no file relies on it today.

`src/storage/seam/` is exempt by path prefix, not by allowlist entry.

#### The allowlist as it stands today

Derived from the code by scanning every `src/**/*.ts` for the six patterns under the comment rule. Twenty-one files, grouped by the step that removes them. The test holds them as one flat, sorted array of exact paths.

Permanent, by the master plan's decision — `src/backup/` enumerates storage at runtime by design, `src/diagnostics/` owns the separate log database and the logging flag, `src/dev/` holds the reset helper, the dump helpers, and the gallery:

- `src/backup/backup_archive.ts`
- `src/backup/persistence_sweep.ts`
- `src/diagnostics/browser_log_store.ts`
- `src/diagnostics/otis_log.ts`
- `src/dev/meeting_dump_console_helper.ts`
- `src/dev/notebook_dump_console_helper.ts`
- `src/dev/storage_reset_console_helper.ts`
- `src/dev/thinking_visuals_gallery.ts`

Removed by Step 2:

- `src/storage/person_information_store.ts`

Removed by Step 3:

- `src/storage/conversation_store.ts`

Removed by Step 4:

- `src/storage/session_state_store.ts`
- `src/storage/user_store.ts`

Removed by Step 5:

- `src/storage/conversation_category_store.ts`
- `src/storage/custom_style_store.ts`
- `src/storage/meeting_store.ts`
- `src/storage/notebook_store.ts`
- `src/storage/technical_config_storage.ts`
- `src/storage/tool_result_store.ts`
- `src/storage/user_database_deletion.ts`

Removed by Step 6:

- `src/storage/usage_records_store.ts`

Permanent for as long as the schema stays where it is, per the decision above:

- `src/storage/indexed_db.ts`

The grouping lives in the test file as comments on the array, so a later step can see at a glance which lines it owns. A step removes an entry by deleting its line; no other change to the test is needed.

#### The assertions

1. No file outside `src/storage/seam/` and outside the allowlist matches any forbidden pattern. The failure message names the file, the pattern, and the offending line's text, so the violation is readable without opening the file.
2. Every allowlist entry exists on disk. A renamed or deleted module cannot leave a dead entry behind.
3. Every allowlist entry still matches at least one forbidden pattern. This is the ratchet: a step that moves a store onto the seam but forgets to delete its allowlist line fails the test, so the allowlist can only shrink and can never outlive the violation it covers.

### Tests

Test files mirror `src/`, as `documentation/platform/technology.md` states and as `tests/storage/` already does, so the seam's tests sit under `tests/storage/seam/`. They import through the `@src` alias and import `describe`, `it`, `expect`, `beforeEach` from `vitest` explicitly, matching `tests/storage/session_state_store.test.ts`.

`fake-indexeddb/auto` is imported as the first line of `tests/storage/seam/database_seam.test.ts` and nowhere else. It is never added to `tests/setup.ts`, so every existing test keeps its environment. The seam reads the global `indexedDB` and `IDBKeyRange` inside function bodies rather than at module scope, so importing `database_seam.ts` in a test without the harness is safe.

`tests/storage/seam/record_validation.test.ts`

- Each of the seven expectations accepts its own type and returns the value.
- Each rejects `undefined`, `null`, and one wrong type, with a `Record_validation_error` whose `field_path` is the one it was given.
- `expect_non_empty_string` rejects the empty string; `expect_number` rejects `NaN`; `expect_object` rejects an array and rejects `null`; `expect_array` accepts the empty array.
- Each optional variant accepts `undefined` and otherwise behaves as its base.
- `expectation_allowing_null` accepts `null` and otherwise delegates; composed with `expectation_allowing_absence` it accepts both.
- `join_field_path` returns the field name with an empty prefix and the dotted path otherwise.

`tests/storage/seam/storage_failure.test.ts`

- `report_storage_failure` throws a `Storage_failure` carrying the location and the detail in its message.
- With a handler registered it calls the handler exactly once, with the same error object it then throws.
- With no handler registered, after `clear_storage_failure_handler`, it only throws.
- A handler that itself throws does not change the error the caller sees.

`tests/storage/seam/local_storage_seam.test.ts`

- `read_JSON_entry` returns `null` for an absent key.
- `read_JSON_entry` raises `Storage_failure` on an unparseable value and on a value that fails the validator, and the message names the entry and the field. The registered handler is called once.
- `write_JSON_entry` raises on a value that fails the validator and writes nothing.
- `mutate_JSON_entry` returns `written` for a `"changed"` answer and the new value reads back; `unchanged` for an `"unchanged"` answer with the stored string untouched; `absent` with no `create`, writing nothing; `created` with `create`, and the created value reads back; `written` for a `"remove"` answer, with the key gone afterwards.
- A key that is not a non-empty string raises `Storage_failure`.
- `read_string_entry`, `write_string_entry`, and `remove_entry` round-trip in both areas and stay separate between them.
- `remove_entry` on an absent key is not an error.

`tests/storage/seam/database_seam.test.ts`

- `read_record` returns `null` for an absent key.
- An unusable key — `undefined` cast through, the empty string, the empty array — raises `Storage_failure` on `read_record`, `delete_record`, and `put_record`, and the registered handler is called once per failure.
- `read_records_by_index_key` with an unusable index key raises instead of returning every record in the index. The assertion stores records for two users and shows that the call raises rather than returning both users' rows.
- `read_records_by_index_key` with a valid key returns only that key's records.
- A record that fails its validator raises `Storage_failure` and the message names the field.
- `count_records_by_index_key` counts one key's records only.
- `mutate_record` returns each of `written`, `created`, `absent`, `unchanged`, and the stored state after each one matches: nothing written for `absent` and for `unchanged`, the created record present for `created`.
- `run_storage_transaction` whose `operate` throws synchronously rejects with that error and nothing is written.
- A browser-raised request error, produced by a `put_record` whose record lacks the store's key path, rejects with the browser's own error, calls no registered handler, and nothing lands.
- A continuation that throws aborts the transaction, rejects with that same error, and nothing written earlier in that transaction lands — asserted with a put issued before the throwing continuation.
- A validator failure inside a continuation, reached through `get_record` on a stored record that no longer matches, rejects with the `Storage_failure` and not with the transaction's abort error, and a put issued earlier in the same transaction did not land.
- The handle's sequence works: a `get_record` continuation issues a `put_record`, whose transaction then commits, and the value reads back afterwards.
- `delete_records_with_key_prefix` on a store keyed by two components deletes every record of one prefix and leaves the neighbouring prefixes, including one whose first component is a string extension of the deleted one.
- `get_primary_keys_by_index_key` hands back the keys of one index key, and a following `delete_record` on each removes exactly those records.

`tests/storage_failure_halt.test.ts`

- After `install_storage_failure_halt`, a reported failure replaces an empty root with the boot wording.
- With content already in the root, the same failure renders the mid-session wording.
- `storage_failure_notice_was_rendered` is false before and true after.
- The notice shows the failure's message in its detail block.
- A second `install_storage_failure_halt` resets the rendered flag.

`tests/storage/seam_boundary.test.ts`

As described above: three assertions, no allowlist entry unverified.

### Documentation

No file under `documentation/` changes in this step. The master plan assigns every documentation change to Step 7, where `documentation/platform/data_and_storage.md` gains the seam section in place of the transaction-helpers paragraph, "Unreadable stored data" gains the mid-session halt, and `documentation/platform/technology.md`'s Testing section gains the boundary test and the harness. Writing any of that now would describe a layer no store uses yet, and the code is the ground truth.

`Status.md` and `documentation/roadmap_and_milestones.md` are updated by the session model, never by an agent.

### Verification

Run these as separate invocations, never chained and never in parallel.

- `npx tsc`.
- `npx vitest run tests/storage/seam/record_validation.test.ts`
- `npx vitest run tests/storage/seam/storage_failure.test.ts`
- `npx vitest run tests/storage/seam/local_storage_seam.test.ts`
- `npx vitest run tests/storage/seam/database_seam.test.ts`
- `npx vitest run tests/storage_failure_halt.test.ts`
- `npx vitest run tests/storage/seam_boundary.test.ts`

Never `npm test`. The gate is `tsc` clean plus these six files green.

If `tsc` reports `Fatal process out of memory`, or many tests crash at once with no assertion behind them: stop and report. Do not retry.

### Risks and open points

- Three tensions with the master plan were found while writing this plan and the master plan was corrected to match it: the Users page gap and L3's visibility close in Step 5, not Step 1, because the errors those paths raise today are not a `Storage_failure`; the `try` in `handle_send` in `src/pages/prompt_box.ts` covers `execute_pending_turn` only, and the `append_turn_to_conversation` call above it is outside it, which Step 3's plan must not assume otherwise; the seam opens the database through the existing opener and the schema stays single-sourced in `src/storage/indexed_db.ts`.
- The seam validates that a key is a non-empty string, which does not catch a key built from an undefined part: `session_state_key(user_id)` in `src/storage/session_state_store.ts` yields a perfectly usable string for an undefined id. The guard against that stays where it is, in `update_current_session_state`, which returns early without a current user. The seam cannot close this class and does not claim to.
- `expect_array` returns `unknown[]`, so a typed list costs the caller a `map` with an indexed field path in every validator. If Step 3 and Step 4 find that repetitive, an `expect_array_of` block is the obvious addition; it is deliberately not added now, because the master plan fixes the block list and nothing yet shows the need.
- The `Mutation_outcome` type is declared in `database_seam.ts` and imported into `local_storage_seam.ts` with `import type`. The alternative homes are worse: `record_validation.ts` is pure and knows nothing about storage, and `storage_failure.ts` is about the error path. A fifth module would break the master plan's module list.
- The abort behaviour on a continuation throw, the key ordering of the prefix range, and the auto-commit timing are asserted against `fake-indexeddb`, not against a browser. `fake-indexeddb` implements the specification these rules come from, but the prefix-delete range in particular has until now been verified only in the browser, per the note in `Tasks/user_management.md`. A browser check of one prefix delete remains worthwhile at the close.
- The boundary test's comment rule is a line-level heuristic. It does not parse TypeScript, so a forbidden identifier inside a template literal or a string on a code line still counts as a violation. `src/backup/backup_archive.ts` has exactly one such line, in an error message, and is permanently allowlisted anyway.
- The halt handler logs through `log_uncaught_error` in `src/diagnostics/file_log.ts`, whose two transports are both off under the test runner. The tests therefore assert the render and the flag, not the log entry. Whether a storage failure reaches the exported diagnostics log is verified in the browser.
