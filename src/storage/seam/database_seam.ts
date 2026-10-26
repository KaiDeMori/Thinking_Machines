import type { Record_validator } from "./record_validation";
import { Record_validation_error } from "./record_validation";
import { report_storage_failure } from "./storage_failure";
import { Database_upgrade_refused, report_database_upgrade_refusal } from "../database_upgrade_refusal";
import { open_personal_data_database } from "../indexed_db";

export type Storage_key = string | readonly Storage_key[];
export type Mutation_outcome = "written" | "created" | "absent" | "unchanged";
export type Record_change_answer = "changed" | "unchanged";

export interface Storage_transaction_handle {
  get_record<Record_type>(parts: {
    store_name: string;
    key: Storage_key;
    validate: Record_validator<Record_type>;
    receive_record: (record: Record_type | null) => void;
  }): void;

  get_all_records<Record_type>(parts: {
    store_name: string;
    validate: Record_validator<Record_type>;
    receive_records: (records: Record_type[]) => void;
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

  count_records(parts: { store_name: string; receive_count: (count: number) => void }): void;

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

  clear_store(parts: { store_name: string }): void;

  mutate_record<Record_type>(parts: {
    store_name: string;
    key: Storage_key;
    validate: Record_validator<Record_type>;
    create?: () => Record_type;
    change: (record: Record_type) => Record_change_answer;
    receive_outcome: (outcome: Mutation_outcome) => void;
  }): void;
}

export async function read_record<Record_type>(parts: {
  store_name: string;
  key: Storage_key;
  validate: Record_validator<Record_type>;
}): Promise<Record_type | null> {
  let result: Record_type | null = null;
  await run_transaction({
    store_names: [parts.store_name],
    mode: "readonly",
    operate: (handle) => {
      handle.get_record({
        store_name: parts.store_name,
        key: parts.key,
        validate: parts.validate,
        receive_record: (record) => {
          result = record;
        },
      });
    },
  });
  return result;
}

export async function read_all_records<Record_type>(parts: {
  store_name: string;
  validate: Record_validator<Record_type>;
}): Promise<Record_type[]> {
  let result: Record_type[] = [];
  await run_transaction({
    store_names: [parts.store_name],
    mode: "readonly",
    operate: (handle) => {
      handle.get_all_records({
        store_name: parts.store_name,
        validate: parts.validate,
        receive_records: (records) => {
          result = records;
        },
      });
    },
  });
  return result;
}

export async function count_records(parts: { store_name: string }): Promise<number> {
  let result = 0;
  await run_transaction({
    store_names: [parts.store_name],
    mode: "readonly",
    operate: (handle) => {
      handle.count_records({
        store_name: parts.store_name,
        receive_count: (count) => {
          result = count;
        },
      });
    },
  });
  return result;
}

export async function put_record<Record_type>(parts: {
  store_name: string;
  record: Record_type;
  validate: Record_validator<Record_type>;
}): Promise<void> {
  await run_transaction({
    store_names: [parts.store_name],
    mode: "readwrite",
    operate: (handle) => {
      handle.put_record({ store_name: parts.store_name, record: parts.record, validate: parts.validate });
    },
  });
}

export async function delete_record(parts: { store_name: string; key: Storage_key }): Promise<void> {
  await run_transaction({
    store_names: [parts.store_name],
    mode: "readwrite",
    operate: (handle) => {
      handle.delete_record({ store_name: parts.store_name, key: parts.key });
    },
  });
}

export async function mutate_record<Record_type>(parts: {
  store_name: string;
  key: Storage_key;
  validate: Record_validator<Record_type>;
  create?: () => Record_type;
  change: (record: Record_type) => Record_change_answer;
}): Promise<Mutation_outcome> {
  let result: Mutation_outcome = "absent";
  await run_transaction({
    store_names: [parts.store_name],
    mode: "readwrite",
    operate: (handle) => {
      handle.mutate_record({
        store_name: parts.store_name,
        key: parts.key,
        validate: parts.validate,
        create: parts.create,
        change: parts.change,
        receive_outcome: (outcome) => {
          result = outcome;
        },
      });
    },
  });
  return result;
}

// The auto-commit rule, invisible in the handle's own types: an IndexedDB transaction commits the moment no request is pending, so every follow-up request inside `operate` has to be issued from a continuation, never awaited, which is why the handle offers no promise-returning operation.
export async function run_storage_transaction(parts: {
  store_names: readonly string[];
  operate: (handle: Storage_transaction_handle) => void;
}): Promise<void> {
  await run_transaction({ store_names: parts.store_names, mode: "readwrite", operate: parts.operate });
}

/**
 * One step of a transaction chained by `run_storage_transaction_steps`. A step:
 * - calls `continue_with` only after it has issued every request that depends on an earlier result of its own — IndexedDB executes requests in the order they are issued, so a read-modify-write issued before an earlier step's put would read the old value;
 * - calls `continue_with` exactly once on every path, including every early return — a step that never continues leaves the later steps unissued, and IndexedDB commits whatever was issued so far;
 * - stays synchronous: never `async`, never awaiting, continuing only from inside handle callbacks. A throw after an `await` would escape the seam's abort path. The `void` return type does not enforce any of this, which is why it is written here instead.
 */
export type Storage_transaction_step = (handle: Storage_transaction_handle, continue_with: () => void) => void;

// Chains the steps through their own continuations inside one run_storage_transaction, so the whole sequence lands whole or not at all. An empty step list has nothing to continue and finishes at once.
export async function run_storage_transaction_steps(parts: {
  store_names: readonly string[];
  steps: readonly Storage_transaction_step[];
}): Promise<void> {
  let last_continued_step_index = -1;

  await run_storage_transaction({
    store_names: parts.store_names,
    operate: (handle) => {
      const run_step = (step_index: number): void => {
        if (step_index >= parts.steps.length) return;
        parts.steps[step_index](handle, () => {
          // A continuation for a step that has already continued means the step continued twice; the throw reaches the seam's abort path through the handle callback that called it, like any other failure inside a step.
          if (last_continued_step_index >= step_index) {
            throw new Error(`Step ${step_index} of a storage transaction continued more than once.`);
          }
          last_continued_step_index = step_index;
          run_step(step_index + 1);
        });
      };
      run_step(0);
    },
  });

  const stalled_step_index = last_continued_step_index + 1;
  if (stalled_step_index < parts.steps.length) {
    throw new Error(
      `Step ${stalled_step_index} of a storage transaction never continued; the transaction committed whatever it had already issued.`,
    );
  }
}

/**
 * Runs the step of an upgrade handler on the version-change transaction of the open that upgrades the personal data database, through the handle every operation of the seam gets: a record read passes its validator, so a record that cannot be read is a storage failure, which shows the storage failure notice as on any read, and a record put passes its validator first.
 * A failure reaches `record_failure_and_abort`, which aborts the version-change transaction, so everything the upgrade handlers did in it rolls back, the stored version with it.
 */
export function run_upgrade_step(parts: {
  upgrade_transaction: IDBTransaction;
  step: Storage_transaction_step;
  record_failure_and_abort: (error: unknown) => void;
  continue_with: () => void;
}): void {
  const handle = create_transaction_handle(parts.upgrade_transaction, parts.record_failure_and_abort);
  run_wrapped(parts.record_failure_and_abort, () => parts.step(handle, parts.continue_with));
}

/**
 * Opens the personal data database at the version of this build and closes it again: the open at a raised version, in whose version-change step the upgrade handlers run, made by the update once its Backup is handed to the browser (src/database_version_check.ts).
 * A refused upgrade stops the application with the database upgrade notice, and a record an upgrade handler cannot read stops it with the storage failure notice, as on any open through the seam.
 */
export async function open_and_close_storage_database(): Promise<void> {
  const database = await open_storage_database();
  database.close();
}

// A refused upgrade reaches its own halt handler here rather than at the opener, so it stops the application from whichever operation opened the database first, including one started inside a floating promise.
async function open_storage_database(): Promise<IDBDatabase> {
  try {
    return await open_personal_data_database();
  } catch (error) {
    if (error instanceof Database_upgrade_refused) report_database_upgrade_refusal(error);
    throw error;
  }
}

// The one internal transaction runner every seam operation goes through, so the validate-before-put ordering, the abort-once rule, and the failure propagation exist once. `run_storage_transaction` is this runner in readwrite mode; every single-request operation above is one call to it with a one-store handle.
async function run_transaction(parts: {
  store_names: readonly string[];
  mode: IDBTransactionMode;
  operate: (handle: Storage_transaction_handle) => void;
}): Promise<void> {
  const database = await open_storage_database();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(Array.from(parts.store_names), parts.mode);
      let pending_failure: unknown;
      const record_failure_and_abort = (error: unknown): void => {
        // Issuing the abort only when nothing is recorded yet keeps a second failing continuation from calling abort on a transaction that is already aborting.
        if (pending_failure !== undefined) return;
        pending_failure = error;
        transaction.abort();
      };

      // Attached before `operate` runs: a throw part way through it would otherwise leave the requests already queued to commit on their own while the caller sees only a rejected promise.
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(pending_failure !== undefined ? pending_failure : transaction.error);
      transaction.onabort = () => reject(pending_failure !== undefined ? pending_failure : transaction.error);

      const handle = create_transaction_handle(transaction, record_failure_and_abort);

      try {
        parts.operate(handle);
      } catch (error) {
        record_failure_and_abort(error);
      }
    });
  } finally {
    database.close();
  }
}

function create_transaction_handle(
  transaction: IDBTransaction,
  record_failure_and_abort: (error: unknown) => void,
): Storage_transaction_handle {
  return {
    get_record(parts) {
      const location = record_location(parts.store_name, parts.key);
      assert_usable_storage_key(parts.key, location);
      const request = transaction.objectStore(parts.store_name).get(as_valid_key(parts.key));
      request.onsuccess = () =>
        run_wrapped(record_failure_and_abort, () => {
          const raw_record: unknown = request.result;
          const record = raw_record === undefined ? null : validate_or_report(location, raw_record, parts.validate);
          parts.receive_record(record);
        });
    },

    get_all_records(parts) {
      const location = all_records_location(parts.store_name);
      const request = transaction.objectStore(parts.store_name).getAll();
      request.onsuccess = () =>
        run_wrapped(record_failure_and_abort, () => {
          const raw_records = request.result as unknown[];
          const records = raw_records.map((raw_record) => validate_or_report(location, raw_record, parts.validate));
          parts.receive_records(records);
        });
    },

    get_records_by_index_key(parts) {
      const location = index_location(parts.store_name, parts.index_name, parts.index_key);
      assert_usable_storage_key(parts.index_key, location);
      const request = transaction
        .objectStore(parts.store_name)
        .index(parts.index_name)
        .getAll(index_key_range(parts.index_key));
      request.onsuccess = () =>
        run_wrapped(record_failure_and_abort, () => {
          const raw_records = request.result as unknown[];
          const records = raw_records.map((raw_record) => validate_or_report(location, raw_record, parts.validate));
          parts.receive_records(records);
        });
    },

    get_primary_keys_by_index_key(parts) {
      const location = index_location(parts.store_name, parts.index_name, parts.index_key);
      assert_usable_storage_key(parts.index_key, location);
      const request = transaction
        .objectStore(parts.store_name)
        .index(parts.index_name)
        .getAllKeys(index_key_range(parts.index_key));
      request.onsuccess = () =>
        run_wrapped(record_failure_and_abort, () => {
          const raw_keys = request.result as unknown[];
          const keys = raw_keys.map((raw_key) => {
            assert_usable_storage_key(raw_key, {
              description: `a primary key returned by ${location.description}`,
              store_name: location.store_name,
            });
            return raw_key;
          });
          parts.receive_keys(keys);
        });
    },

    count_records(parts) {
      const request = transaction.objectStore(parts.store_name).count();
      request.onsuccess = () =>
        run_wrapped(record_failure_and_abort, () => {
          parts.receive_count(request.result);
        });
    },

    count_records_by_index_key(parts) {
      const location = index_location(parts.store_name, parts.index_name, parts.index_key);
      assert_usable_storage_key(parts.index_key, location);
      const request = transaction
        .objectStore(parts.store_name)
        .index(parts.index_name)
        .count(index_key_range(parts.index_key));
      request.onsuccess = () =>
        run_wrapped(record_failure_and_abort, () => {
          parts.receive_count(request.result);
        });
    },

    put_record(parts) {
      const location = put_location(parts.store_name);
      validate_or_report(location, parts.record, parts.validate);
      transaction.objectStore(parts.store_name).put(parts.record);
    },

    delete_record(parts) {
      const location = record_location(parts.store_name, parts.key);
      assert_usable_storage_key(parts.key, location);
      transaction.objectStore(parts.store_name).delete(as_valid_key(parts.key));
    },

    clear_store(parts) {
      transaction.objectStore(parts.store_name).clear();
    },

    mutate_record(parts) {
      const location = record_location(parts.store_name, parts.key);
      assert_usable_storage_key(parts.key, location);
      const store = transaction.objectStore(parts.store_name);
      const get_request = store.get(as_valid_key(parts.key));
      get_request.onsuccess = () =>
        run_wrapped(record_failure_and_abort, () => {
          const raw_record: unknown = get_request.result;
          if (raw_record === undefined) {
            if (!parts.create) {
              parts.receive_outcome("absent");
              return;
            }
            const created_record = parts.create();
            parts.change(created_record);
            validate_or_report(location, created_record, parts.validate);
            store.put(created_record);
            parts.receive_outcome("created");
            return;
          }
          const current_record = validate_or_report(location, raw_record, parts.validate);
          const answer = parts.change(current_record);
          if (answer === "unchanged") {
            parts.receive_outcome("unchanged");
            return;
          }
          validate_or_report(location, current_record, parts.validate);
          store.put(current_record);
          parts.receive_outcome("written");
        });
    },
  };
}

function run_wrapped(record_failure_and_abort: (error: unknown) => void, work: () => void): void {
  try {
    work();
  } catch (error) {
    record_failure_and_abort(error);
  }
}

function validate_or_report<Record_type>(
  location: Storage_location,
  raw_value: unknown,
  validate: Record_validator<Record_type>,
): Record_type {
  try {
    return validate(raw_value);
  } catch (error) {
    if (error instanceof Record_validation_error) {
      return report_storage_failure({
        location: `${location.description}, field "${error.field_path}"`,
        detail: error.message,
        cause: error,
        without_stored_value: {
          store: location.store_name,
          field: error.field_path_without_stored_value,
          reason: error.reason_without_stored_value,
        },
      });
    }
    throw error;
  }
}

// Two layers guard the same hole: this check raises a readable failure naming the store and the key, and every index query is wrapped in IDBKeyRange.only regardless, because IDBIndex.getAll treats an absent query as "every record in the index" while IDBObjectStore.delete treats the same value as invalid — an index query is never handed a bare value.
function assert_usable_storage_key(key: unknown, location: Storage_location): asserts key is Storage_key {
  if (typeof key === "string") {
    if (key === "") report_unusable_key(location, "the key is an empty string");
    return;
  }
  if (Array.isArray(key)) {
    if (key.length === 0) report_unusable_key(location, "the key is an empty array");
    for (const element of key) assert_usable_storage_key(element, location);
    return;
  }
  report_unusable_key(location, `the key is not a usable key (received ${describe_key_type(key)})`);
}

// The detail of an unusable key names at most the type of the key, never the key, so it serves as the reason as it stands.
function report_unusable_key(location: Storage_location, detail: string): never {
  return report_storage_failure({
    location: location.description,
    detail,
    without_stored_value: { store: location.store_name, reason: detail },
  });
}

function index_key_range(index_key: Storage_key): IDBKeyRange {
  return IDBKeyRange.only(as_valid_key(index_key));
}

function as_valid_key(key: Storage_key | readonly unknown[]): IDBValidKey {
  return key as unknown as IDBValidKey;
}

// Where a failing operation stood. The description goes into the message, which can quote the key of a record; the store name is all of it that the diagnostics log holds.
interface Storage_location {
  description: string;
  store_name: string;
}

function record_location(store_name: string, key: Storage_key): Storage_location {
  return { description: `the record ${describe_storage_key(key)} in store "${store_name}"`, store_name };
}

function all_records_location(store_name: string): Storage_location {
  return { description: `a record in store "${store_name}"`, store_name };
}

function index_location(store_name: string, index_name: string, index_key: Storage_key): Storage_location {
  return {
    description: `the index "${index_name}" of store "${store_name}" with key ${describe_storage_key(index_key)}`,
    store_name,
  };
}

function put_location(store_name: string): Storage_location {
  return { description: `a record put into store "${store_name}"`, store_name };
}

function describe_storage_key(key: unknown): string {
  if (typeof key === "string") return JSON.stringify(key);
  if (Array.isArray(key)) return `[${key.map(describe_storage_key).join(", ")}]`;
  return describe_key_type(key);
}

function describe_key_type(key: unknown): string {
  if (key === null) return "null";
  if (key === undefined) return "undefined";
  return typeof key;
}
