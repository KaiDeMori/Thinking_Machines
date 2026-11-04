import { Database_upgrade_refused } from "./database_upgrade_refusal";
import type { Prefixed_storage_identifier } from "./storage_prefix";

const personal_data_database_name: Prefixed_storage_identifier = "otis_dio_personal_data";

const database_version = 2; //MUST NEVER BE CHANGED BY AND AGENT!!

export const conversations_store_name = "conversations";
export const conversations_by_category_index_name = "by_category";
export const conversation_categories_store_name = "conversation_categories";
export const notebooks_store_name = "notebooks";
export const person_information_store_name = "person_information";
export const meetings_store_name = "meetings";
export const custom_styles_store_name = "custom_styles";
export const tool_results_store_name = "tool_results";
export const tool_results_by_turn_index_name = "by_turn_id";
export const usage_records_store_name = "usage_records";
export const pagemarks_store_name = "pagemarks";
export const pagemarks_by_conversation_index_name = "by_conversation_id";

// The copy stores of the upgrade handler of database version 2, created by that handler and by nothing else: each holds every record of its own store, the conversations or the meetings, that the move or its backfill changed, as version 1 stored it, a conversation with the settings the conversation settings backfill gave it, keyed as in its own store. Nothing in the app reads them; they are for a repair by hand. A database created at version 2 has none.
export const conversations_of_version_1_store_name = "conversations_of_version_1";
export const meetings_of_version_1_store_name = "meetings_of_version_1";
export const copy_store_names: readonly string[] = [conversations_of_version_1_store_name, meetings_of_version_1_store_name];

/**
 * An upgrade handler: run in the version-change transaction when the stored data is one version below its own, it moves the stored data into the shape of its own version. It receives that transaction, on which it can create object stores, such as a copy store through `create_copy_store`.
 * It calls `continue_with` once, after it has issued its last request, so the upgrade handler of the next version reads what this one wrote.
 * A failure it hands to `record_failure_and_abort` aborts the version-change transaction, which rolls back everything the upgrade handlers did in it, the object stores they created included, leaving the records and the stored version exactly as they were.
 */
export type Upgrade_handler = (parts: {
  upgrade_transaction: IDBTransaction;
  record_failure_and_abort: (error: unknown) => void;
  continue_with: () => void;
}) => void;

// Keyed by the database version each handler moves the stored data into. Filled through register_upgrade_handler before the first open (src/main.ts) rather than imported here, because a handler reads and writes through the seam and the stores, and every one of those modules imports this one.
const upgrade_handlers: Partial<Record<number, Upgrade_handler>> = {};

export function register_upgrade_handler(parts: { version: number; handler: Upgrade_handler }): void {
  upgrade_handlers[parts.version] = parts.handler;
}

// The version this build opens the personal data database at, which the restore of a Backup moves an archive of an earlier version up to.
export function database_version_of_this_build(): number {
  return database_version;
}

export function open_personal_data_database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open_request = indexedDB.open(personal_data_database_name, database_version);
    let version_change_failure: unknown;
    open_request.onupgradeneeded = (event) => {
      run_version_change({
        open_request,
        stored_version: event.oldVersion,
        opened_version: database_version,
        record_failure_and_abort: (error) => {
          // The first failure is the cause; the abort is issued once.
          if (version_change_failure !== undefined) return;
          version_change_failure = error;
          open_request.transaction?.abort();
        },
      });
    };
    open_request.onsuccess = () => resolve(open_request.result);
    open_request.onerror = () => {
      if (version_change_failure !== undefined) {
        reject(version_change_failure);
        return;
      }
      const open_error = open_request.error;
      // Opening below the stored version fails the request outright, without ever running the upgrade handler above, so this is the one refusal that has to be recognised from the error itself.
      if (open_error !== null && open_error.name === "VersionError") {
        read_stored_database_version().then(
          (stored_version) =>
            reject(new Database_upgrade_refused({ stored_version, opened_version: database_version })),
          () => reject(open_error),
        );
        return;
      }
      reject(open_error);
    };
  });
}

// A failed open reports that the version is wrong but not what it is. Opening without a version attaches to whatever version exists and never triggers an upgrade, so it reads the stored number back without touching the data. Reached only after a VersionError, which means the database exists, so the create-on-absent behaviour of a versionless open is out of reach.
function read_stored_database_version(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe_request = indexedDB.open(personal_data_database_name);
    probe_request.onsuccess = () => {
      const database = probe_request.result;
      const stored_version = database.version;
      database.close();
      resolve(stored_version);
    };
    probe_request.onerror = () => reject(probe_request.error);
  });
}

// The version the personal data database in this browser has, null when there is none, beside the version this build opens it at, `database_version`.
export interface Database_versions {
  stored_version: number | null;
  opened_version: number;
}

/**
 * Reads the version of the personal data database through an open without a version, which neither raises its version nor creates it, for the version check before the first open of a start (src/database_version_check.ts), which compares it with the version this build opens at.
 */
export async function read_database_versions(): Promise<Database_versions> {
  const database = await open_at_stored_version_without_creating();
  if (database === null) return { stored_version: null, opened_version: database_version };
  const stored_version = database.version;
  database.close();
  return { stored_version, opened_version: database_version };
}

/**
 * Opens the personal data database at the version it has, so no upgrade handler runs and the records are read as the build that wrote them stored them: the Backup the update makes before the first open at a raised version reads through it. There being no database is a failure, since there is nothing to read.
 */
export async function open_personal_data_database_at_stored_version(): Promise<IDBDatabase> {
  const database = await open_at_stored_version_without_creating();
  if (database === null) throw new Error("There is no personal data database to read at its stored version.");
  return database;
}

// An open without a version attaches to the version that exists and runs no version-change step on a database that exists. On a database that does not exist it would create one at version 1 without object stores, which the open at `database_version` would then take for stored data, so its version-change step, which runs only there, is aborted: nothing is created, and the answer is null. A database at version 0, which a browser may keep after such an abort, answers null as well.
function open_at_stored_version_without_creating(): Promise<IDBDatabase | null> {
  return new Promise((resolve, reject) => {
    const open_request = indexedDB.open(personal_data_database_name);
    let database_is_absent = false;
    open_request.onupgradeneeded = () => {
      database_is_absent = true;
      open_request.transaction?.abort();
    };
    open_request.onsuccess = () => {
      const database = open_request.result;
      if (database.version === 0) {
        database.close();
        resolve(null);
        return;
      }
      resolve(database);
    };
    open_request.onerror = () => {
      if (database_is_absent) {
        resolve(null);
        return;
      }
      reject(open_request.error);
    };
  });
}

/**
 * The version-change step of an open of the personal data database, run in its upgradeneeded event.
 * A database that has never existed reports a stored version of zero and receives its object stores.
 * Any other stored version means this browser holds records written under an earlier schema. They receive the upgrade handler of every version above the stored one up to the opened one, one after the other, in the version-change transaction, so the move lands whole with the new version or not at all. When one of those versions has no upgrade handler, the open is refused: the version-change transaction aborts, leaving the records and the stored version exactly as they were.
 * Exported for the tests of an upgrade handler, which run this step from an open at the version of the handler.
 */
export function run_version_change(parts: {
  open_request: IDBOpenDBRequest;
  stored_version: number;
  opened_version: number;
  record_failure_and_abort: (error: unknown) => void;
}): void {
  if (parts.stored_version === 0) {
    create_object_stores(parts.open_request.result);
    return;
  }
  const upgrade_transaction = parts.open_request.transaction;
  const handlers = upgrade_handlers_between(parts.stored_version, parts.opened_version);
  // Inside upgradeneeded the open request always holds its version-change transaction; without one, nothing could be moved, so the open is refused.
  if (upgrade_transaction === null || handlers === null) {
    parts.record_failure_and_abort(
      new Database_upgrade_refused({ stored_version: parts.stored_version, opened_version: parts.opened_version }),
    );
    return;
  }
  // Each handler starts from the continuation of the one before it, so its requests are issued after every request of the earlier handler, and IndexedDB runs them in that order.
  const run_handler_at = (index: number): void => {
    const handler = handlers[index];
    if (handler === undefined) return;
    try {
      handler({
        upgrade_transaction,
        record_failure_and_abort: parts.record_failure_and_abort,
        continue_with: () => run_handler_at(index + 1),
      });
    } catch (error) {
      parts.record_failure_and_abort(error);
    }
  };
  run_handler_at(0);
}

// The upgrade handler of every version above the stored one up to the opened one, in order, or null when one of those versions has none.
function upgrade_handlers_between(stored_version: number, opened_version: number): Upgrade_handler[] | null {
  const handlers: Upgrade_handler[] = [];
  for (let version = stored_version + 1; version <= opened_version; version += 1) {
    const handler = upgrade_handlers[version];
    if (handler === undefined) return null;
    handlers.push(handler);
  }
  return handlers;
}

// Creates every object store the database lacks, with its indexes. Reached on a database that does not exist, where every store is absent, and from the upgrade handler of database version 2, on a database created before some of its stores were added, where the guards leave every existing store as it is.
export function create_object_stores(database: IDBDatabase): void {
  if (!database.objectStoreNames.contains(conversations_store_name)) {
    const conversations = database.createObjectStore(conversations_store_name, { keyPath: "conversation_id" });
    // A conversation without a category carries no category_id and is absent from this index, so it holds exactly the conversations with a category and a count on it tells whether a category is empty.
    conversations.createIndex(conversations_by_category_index_name, "category_id");
  }
  if (!database.objectStoreNames.contains(conversation_categories_store_name)) {
    database.createObjectStore(conversation_categories_store_name, { keyPath: "category_id" });
  }
  if (!database.objectStoreNames.contains(notebooks_store_name)) {
    database.createObjectStore(notebooks_store_name, { keyPath: "notebook_id" });
  }
  if (!database.objectStoreNames.contains(person_information_store_name)) {
    database.createObjectStore(person_information_store_name, { keyPath: "person_information_id" });
  }
  if (!database.objectStoreNames.contains(meetings_store_name)) {
    database.createObjectStore(meetings_store_name, { keyPath: "meeting_kind" });
  }
  if (!database.objectStoreNames.contains(custom_styles_store_name)) {
    database.createObjectStore(custom_styles_store_name, { keyPath: "style_id" });
  }
  if (!database.objectStoreNames.contains(tool_results_store_name)) {
    const tool_results = database.createObjectStore(tool_results_store_name, {
      keyPath: ["turn_id", "tool_use_id"],
    });
    tool_results.createIndex(tool_results_by_turn_index_name, "turn_id");
  }
  if (!database.objectStoreNames.contains(usage_records_store_name)) {
    // Keyed by the browser in the order of appending, so a read of all records gives them in that order.
    database.createObjectStore(usage_records_store_name, { autoIncrement: true });
  }
  if (!database.objectStoreNames.contains(pagemarks_store_name)) {
    const pagemarks = database.createObjectStore(pagemarks_store_name, { keyPath: ["conversation_id", "turn_id"] });
    pagemarks.createIndex(pagemarks_by_conversation_index_name, "conversation_id");
  }
}

// Creates a copy store in the version-change transaction an upgrade handler receives, with the key path of the store whose records it copies, so a copied record keeps the key it has in its own store. A copy store that exists is left as it is. An abort of the version-change transaction takes the copy store away again, together with every record the handler wrote.
export function create_copy_store(parts: {
  upgrade_transaction: IDBTransaction;
  copy_store_name: string;
  copied_store_name: string;
}): void {
  const database = parts.upgrade_transaction.db;
  if (database.objectStoreNames.contains(parts.copy_store_name)) return;
  const key_path = parts.upgrade_transaction.objectStore(parts.copied_store_name).keyPath;
  database.createObjectStore(parts.copy_store_name, { keyPath: key_path });
}

// Resolves on the transaction, not on the individual request: an IndexedDB transaction auto-commits once it goes idle, so a get-then-put inside `operate` runs as one atomic read-modify-write.
export function run_write_transaction(
  database: IDBDatabase,
  store_name: string,
  operate: (store: IDBObjectStore) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(store_name, "readwrite");
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
    try {
      operate(transaction.objectStore(store_name));
    } catch (error) {
      // A throw part way through operate leaves its earlier requests queued; without the abort they commit on their own while the caller sees only the rejection and reads it as "nothing happened".
      transaction.abort();
      reject(error);
    }
  });
}

export function await_request<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
