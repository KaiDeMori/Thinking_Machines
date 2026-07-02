// The single IndexedDB database for everything heavy and per-user: Topics, the per-user
// notebook (the model-of-the-user reserved page plus any dynamic pages), and the per-user profile
// (the active situation). Small config stays in localStorage (see planning/data_and_storage.md).
// The schema lives here in one place so the stores are created in the same upgrade; bump the
// version when the shape changes (storage is wiped between tests, so there is no migration yet).

const database_name = "thinking_machines";
const database_version = 1; //do NOT change for now

export const topics_store_name = "topics";
export const topics_created_at_index_name = "by_created_at";
export const user_profiles_store_name = "user_profiles";
export const notebooks_store_name = "notebooks";
export const conversations_store_name = "conversations";

export function open_thinking_machines_database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open_request = indexedDB.open(database_name, database_version);
    open_request.onupgradeneeded = () => {
      const database = open_request.result;
      if (!database.objectStoreNames.contains(topics_store_name)) {
        const topics = database.createObjectStore(topics_store_name, { keyPath: "topic_id" });
        topics.createIndex(topics_created_at_index_name, "created_at");
      }
      if (!database.objectStoreNames.contains(user_profiles_store_name)) {
        database.createObjectStore(user_profiles_store_name, { keyPath: "user_id" });
      }
      if (!database.objectStoreNames.contains(notebooks_store_name)) {
        database.createObjectStore(notebooks_store_name, { keyPath: "user_id" });
      }
      if (!database.objectStoreNames.contains(conversations_store_name)) {
        database.createObjectStore(conversations_store_name, {
          keyPath: ["user_id", "conversation_kind"],
        });
      }
    };
    open_request.onsuccess = () => resolve(open_request.result);
    open_request.onerror = () => reject(open_request.error);
  });
}

// Resolves once a write transaction commits. `operate` issues its IndexedDB requests
// synchronously against the store; the promise settles on the transaction, not the request,
// so read-modify-write (get then put) within `operate` is safe.
export function run_write_transaction(
  database: IDBDatabase,
  store_name: string,
  operate: (store: IDBObjectStore) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(store_name, "readwrite");
    operate(transaction.objectStore(store_name));
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

export function await_request<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
