import { Database_upgrade_refused } from "./database_upgrade_refusal";
import type { Prefixed_storage_identifier } from "./storage_prefix";

const personal_data_database_name: Prefixed_storage_identifier = "otis_dio_personal_data";

const database_version = 1; //MUST NEVER BE CHANGED BY AND AGENT!!

export const conversations_store_name = "conversations";
export const conversations_created_at_index_name = "by_created_at";
export const conversations_by_user_index_name = "by_user";
export const conversations_by_category_index_name = "by_category";
export const conversation_categories_store_name = "conversation_categories";
export const conversation_categories_by_user_index_name = "by_user";
export const notebooks_store_name = "notebooks";
export const person_information_store_name = "person_information";
export const meetings_store_name = "meetings";
export const custom_styles_store_name = "custom_styles";
export const custom_styles_by_user_index_name = "by_user";
export const tool_results_store_name = "tool_results";
export const tool_results_by_turn_index_name = "by_turn_id";

export function open_personal_data_database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open_request = indexedDB.open(personal_data_database_name, database_version);
    let upgrade_refusal: Database_upgrade_refused | undefined;
    open_request.onupgradeneeded = (event) => {
      // A database that has never existed reports an old version of zero, so any other value means this browser already holds records written under an earlier schema. Aborting the version-change transaction rolls the whole upgrade back, leaving those records and the stored version exactly as they were.
      if (event.oldVersion !== 0) {
        upgrade_refusal = new Database_upgrade_refused({
          stored_version: event.oldVersion,
          opened_version: database_version,
        });
        const upgrade_transaction = open_request.transaction;
        if (upgrade_transaction !== null) upgrade_transaction.abort();
        return;
      }
      create_object_stores(open_request.result);
    };
    open_request.onsuccess = () => resolve(open_request.result);
    open_request.onerror = () => {
      if (upgrade_refusal !== undefined) {
        reject(upgrade_refusal);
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

// Reached only on a database that does not exist, so every store is absent; the guards keep the function correct on its own terms rather than on its caller's.
function create_object_stores(database: IDBDatabase): void {
  if (!database.objectStoreNames.contains(conversations_store_name)) {
    const conversations = database.createObjectStore(conversations_store_name, { keyPath: "conversation_id" });
    conversations.createIndex(conversations_created_at_index_name, "created_at");
    conversations.createIndex(conversations_by_user_index_name, "user_id");
    // A conversation without a category carries no category_id and is absent from this index, so it holds exactly the conversations with a category and a count on it tells whether a category is empty.
    conversations.createIndex(conversations_by_category_index_name, "category_id");
  }
  if (!database.objectStoreNames.contains(conversation_categories_store_name)) {
    const conversation_categories = database.createObjectStore(conversation_categories_store_name, {
      keyPath: "category_id",
    });
    conversation_categories.createIndex(conversation_categories_by_user_index_name, "user_id");
  }
  if (!database.objectStoreNames.contains(notebooks_store_name)) {
    database.createObjectStore(notebooks_store_name, { keyPath: "user_id" });
  }
  if (!database.objectStoreNames.contains(person_information_store_name)) {
    database.createObjectStore(person_information_store_name, { keyPath: "user_id" });
  }
  if (!database.objectStoreNames.contains(meetings_store_name)) {
    database.createObjectStore(meetings_store_name, {
      keyPath: ["user_id", "meeting_kind"],
    });
  }
  if (!database.objectStoreNames.contains(custom_styles_store_name)) {
    const custom_styles = database.createObjectStore(custom_styles_store_name, {
      keyPath: "style_id",
    });
    custom_styles.createIndex(custom_styles_by_user_index_name, "user_id");
  }
  if (!database.objectStoreNames.contains(tool_results_store_name)) {
    const tool_results = database.createObjectStore(tool_results_store_name, {
      keyPath: ["turn_id", "tool_use_id"],
    });
    tool_results.createIndex(tool_results_by_turn_index_name, "turn_id");
  }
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
