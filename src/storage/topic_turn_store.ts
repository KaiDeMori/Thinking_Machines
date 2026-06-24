// Conversation turns live in IndexedDB — the decided home for everything heavy (Topic and
// conversation history), with localStorage reserved for small config (see
// planning/data_and_storage.md). M1 keeps one implicit Topic; the record already carries a
// topic_id so the eventual shelf of Topics needs no migration. The actual DB round-trip is
// verified manually in the browser (the "survives a reload" check), matching how the
// network seam is exercised; the pure record builder below is what unit tests can cover.

const topic_turn_database_name = "thinking_machines";
const topic_turn_database_version = 1;
const topic_turn_store_name = "topic_turns";
const created_at_index_name = "by_created_at";

// M1 has no Topic shelf yet, so every turn belongs to this single implicit Topic.
export const walking_skeleton_topic_id = "walking_skeleton_topic";

export interface Stored_turn {
  turn_id: string;
  topic_id: string;
  intent_id: string;
  user_prompt: string;
  soki_reply: string;
  created_at: number;
}

export function build_turn_record(parts: {
  topic_id: string;
  intent_id: string;
  user_prompt: string;
  soki_reply: string;
}): Stored_turn {
  return {
    turn_id: crypto.randomUUID(),
    topic_id: parts.topic_id,
    intent_id: parts.intent_id,
    user_prompt: parts.user_prompt,
    soki_reply: parts.soki_reply,
    created_at: Date.now(),
  };
}

export async function append_turn(turn: Stored_turn): Promise<void> {
  const database = await open_topic_turn_database();
  try {
    await run_write_transaction(database, (store) => store.put(turn));
  } finally {
    database.close();
  }
}

export async function read_all_turns(): Promise<Stored_turn[]> {
  const database = await open_topic_turn_database();
  try {
    const turns = await read_turns_in_created_order(database);
    return turns;
  } finally {
    database.close();
  }
}

function open_topic_turn_database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open_request = indexedDB.open(
      topic_turn_database_name,
      topic_turn_database_version,
    );
    open_request.onupgradeneeded = () => {
      const database = open_request.result;
      if (!database.objectStoreNames.contains(topic_turn_store_name)) {
        const store = database.createObjectStore(topic_turn_store_name, {
          keyPath: "turn_id",
        });
        store.createIndex(created_at_index_name, "created_at");
      }
    };
    open_request.onsuccess = () => resolve(open_request.result);
    open_request.onerror = () => reject(open_request.error);
  });
}

function run_write_transaction(
  database: IDBDatabase,
  operate: (store: IDBObjectStore) => IDBRequest,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(topic_turn_store_name, "readwrite");
    operate(transaction.objectStore(topic_turn_store_name));
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

function read_turns_in_created_order(database: IDBDatabase): Promise<Stored_turn[]> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(topic_turn_store_name, "readonly");
    const index = transaction.objectStore(topic_turn_store_name).index(created_at_index_name);
    const get_all_request = index.getAll();
    get_all_request.onsuccess = () => resolve(get_all_request.result as Stored_turn[]);
    get_all_request.onerror = () => reject(get_all_request.error);
  });
}
