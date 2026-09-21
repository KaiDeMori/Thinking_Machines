const database_name = "thinking_machines";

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

export function open_thinking_machines_database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open_request = indexedDB.open(database_name, database_version);
    open_request.onupgradeneeded = () => {
      const database = open_request.result;
      // Storage is pre-release, so a schema change to conversations resets it outright rather than migrating — unconditional, not the idempotent if-missing guard the other stores use below.
      if (database.objectStoreNames.contains(conversations_store_name)) {
        database.deleteObjectStore(conversations_store_name);
      }
      const conversations = database.createObjectStore(conversations_store_name, { keyPath: "conversation_id" });
      conversations.createIndex(conversations_created_at_index_name, "created_at");
      conversations.createIndex(conversations_by_user_index_name, "user_id");
      // A conversation without a category carries no category_id and is absent from this index, so it holds exactly the conversations with a category and a count on it tells whether a category is empty.
      conversations.createIndex(conversations_by_category_index_name, "category_id");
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
    };
    open_request.onsuccess = () => resolve(open_request.result);
    open_request.onerror = () => reject(open_request.error);
  });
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

// The multi-store sibling: one readwrite transaction over several stores, and the callback receives the transaction itself. Inside it, every follow-up request must be issued from a previous request's onsuccess handler and nothing awaited, because the transaction auto-commits the moment no request is pending; a chain built that way lands whole or not at all.
export function run_multi_store_write_transaction(
  database: IDBDatabase,
  store_names: string[],
  operate: (transaction: IDBTransaction) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(store_names, "readwrite");
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
    try {
      operate(transaction);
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
