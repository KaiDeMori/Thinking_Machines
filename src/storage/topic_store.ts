const topic_database_name = "thinking_machines";
const topic_database_version = 1;
const topic_store_name = "topics";
const created_at_index_name = "by_created_at";
const turn_draft_storage_key = "thinking_machines.turn_draft";

export interface Stored_turn {
  turn_id: string;
  intent_id: string;
  user_prompt: string;
  soki_reply: string | null;
  turn_status: "awaiting_reply" | "complete";
  created_at: number;
}

export interface Stored_topic {
  topic_id: string;
  intent_id: string;
  created_at: number;
  turns: Stored_turn[];
}

export function build_pending_turn_record(parts: {
  intent_id: string;
  user_prompt: string;
}): Stored_turn {
  return {
    turn_id: crypto.randomUUID(),
    intent_id: parts.intent_id,
    user_prompt: parts.user_prompt,
    soki_reply: null,
    turn_status: "awaiting_reply",
    created_at: Date.now(),
  };
}

export async function create_topic(intent_id: string): Promise<Stored_topic> {
  const topic: Stored_topic = {
    topic_id: crypto.randomUUID(),
    intent_id,
    created_at: Date.now(),
    turns: [],
  };
  const database = await open_topic_database();
  try {
    await run_write_transaction(database, (store) => store.put(topic));
  } finally {
    database.close();
  }
  return topic;
}

export async function read_active_topic(): Promise<Stored_topic | null> {
  const database = await open_topic_database();
  try {
    const topics = await read_topics_in_created_order(database);
    return topics[topics.length - 1] ?? null;
  } finally {
    database.close();
  }
}

export async function has_any_topics(): Promise<boolean> {
  const database = await open_topic_database();
  try {
    return await new Promise<boolean>((resolve, reject) => {
      const transaction = database.transaction(topic_store_name, "readonly");
      const store = transaction.objectStore(topic_store_name);
      const count_request = store.count();
      count_request.onsuccess = () => resolve(count_request.result > 0);
      count_request.onerror = () => reject(count_request.error);
    });
  } finally {
    database.close();
  }
}

export async function append_turn_to_topic(
  topic_id: string,
  turn: Stored_turn,
): Promise<void> {
  const database = await open_topic_database();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(topic_store_name, "readwrite");
      const store = transaction.objectStore(topic_store_name);
      const get_request = store.get(topic_id);
      get_request.onsuccess = () => {
        const topic = get_request.result as Stored_topic | undefined;
        if (topic) {
          topic.turns.push(turn);
          store.put(topic);
        }
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export async function update_turn_in_topic(
  topic_id: string,
  turn_id: string,
  soki_reply: string,
): Promise<void> {
  const database = await open_topic_database();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(topic_store_name, "readwrite");
      const store = transaction.objectStore(topic_store_name);
      const get_request = store.get(topic_id);
      get_request.onsuccess = () => {
        const topic = get_request.result as Stored_topic | undefined;
        if (topic) {
          const turn = topic.turns.find((t) => t.turn_id === turn_id);
          if (turn) {
            turn.soki_reply = soki_reply;
            turn.turn_status = "complete";
          }
          store.put(topic);
        }
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export function save_turn_draft(text: string): void {
  window.localStorage.setItem(turn_draft_storage_key, text);
}

export function read_turn_draft(): string | null {
  return window.localStorage.getItem(turn_draft_storage_key);
}

export function clear_turn_draft(): void {
  window.localStorage.removeItem(turn_draft_storage_key);
}

function open_topic_database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open_request = indexedDB.open(topic_database_name, topic_database_version);
    open_request.onupgradeneeded = () => {
      const database = open_request.result;
      if (!database.objectStoreNames.contains(topic_store_name)) {
        const store = database.createObjectStore(topic_store_name, { keyPath: "topic_id" });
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
    const transaction = database.transaction(topic_store_name, "readwrite");
    operate(transaction.objectStore(topic_store_name));
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

function read_topics_in_created_order(database: IDBDatabase): Promise<Stored_topic[]> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(topic_store_name, "readonly");
    const index = transaction.objectStore(topic_store_name).index(created_at_index_name);
    const get_all_request = index.getAll();
    get_all_request.onsuccess = () => resolve(get_all_request.result as Stored_topic[]);
    get_all_request.onerror = () => reject(get_all_request.error);
  });
}
