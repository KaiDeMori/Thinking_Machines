import {
  await_request,
  open_thinking_machines_database,
  run_write_transaction,
  topics_created_at_index_name,
  topics_store_name,
} from "./indexed_db";

// A Topic is the working thread for one thing the user is thinking about. There is a shelf
// of Topics per user and at most one active Topic, named by the active-Topic pointer in
// localStorage (see planning/data_and_storage.md and planning/application_flow.md). The
// in-progress prompt draft also lives in localStorage so an accidental reload never loses
// the user's words.

const active_topic_pointer_storage_key = "thinking_machines.active_topic_id";
const turn_draft_storage_key = "thinking_machines.turn_draft";

// A Topic's title is the user's opening words — the thing they came to think about — so it is
// unknown until the first turn is sent. Long enough to be recognisable on the Home shelf, short
// enough not to wrap.
const max_topic_title_length = 60;

// A turn moves through three states: "awaiting_reply" once persisted but before the model
// answers; "ready_to_reveal" once the reply is stored but the user has not yet asked to see
// it (the deferred reveal — the answer waits patiently across reloads); "complete" once the
// user has revealed it, after which it joins the conversation history and is replayed into
// context. See planning/thinking_time.md.
export interface Stored_turn {
  turn_id: string;
  intent_id: string;
  user_prompt: string;
  soki_reply: string | null;
  turn_status: "awaiting_reply" | "ready_to_reveal" | "complete";
  created_at: string;
}

export interface Stored_topic {
  topic_id: string;
  user_id: string;
  intent_id: string;
  description: string;
  created_at: string;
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
    created_at: new Date().toISOString(),
  };
}

export async function create_topic(parts: {
  topic_id: string;
  user_id: string;
  intent_id: string;
}): Promise<Stored_topic> {
  const topic: Stored_topic = {
    topic_id: parts.topic_id,
    user_id: parts.user_id,
    intent_id: parts.intent_id,
    description: "",
    created_at: new Date().toISOString(),
    turns: [],
  };
  const database = await open_thinking_machines_database();
  try {
    await run_write_transaction(database, topics_store_name, (store) => store.put(topic));
  } finally {
    database.close();
  }
  return topic;
}

// The shelf: every Topic owned by the user, newest first.
export async function read_topics_for_user(user_id: string): Promise<Stored_topic[]> {
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(topics_store_name, "readonly");
    const index = transaction.objectStore(topics_store_name).index(topics_created_at_index_name);
    const all_topics = await await_request(index.getAll() as IDBRequest<Stored_topic[]>);
    return all_topics.filter((topic) => topic.user_id === user_id).reverse();
  } finally {
    database.close();
  }
}

export async function read_topic_by_id(topic_id: string): Promise<Stored_topic | null> {
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(topics_store_name, "readonly");
    const store = transaction.objectStore(topics_store_name);
    const topic = await await_request(store.get(topic_id) as IDBRequest<Stored_topic | undefined>);
    return topic ?? null;
  } finally {
    database.close();
  }
}

export async function read_active_topic(): Promise<Stored_topic | null> {
  const active_topic_id = read_active_topic_pointer();
  return active_topic_id ? read_topic_by_id(active_topic_id) : null;
}

export async function update_topic_intent(topic_id: string, intent_id: string): Promise<void> {
  await mutate_topic(topic_id, (topic) => {
    topic.intent_id = intent_id;
  });
}

export async function append_turn_to_topic(topic_id: string, turn: Stored_turn): Promise<void> {
  await mutate_topic(topic_id, (topic) => {
    // The Topic takes its title from the user's opening words, set once on the first real turn.
    if (!topic.description && turn.user_prompt.trim()) {
      topic.description = derive_topic_title(turn.user_prompt);
    }
    topic.turns.push(turn);
  });
}

// Turns the user's opening prompt into a shelf title: the first non-empty line, with runs of
// whitespace collapsed and the tail trimmed to a readable length (an ellipsis marks the cut).
export function derive_topic_title(user_prompt: string): string {
  const first_line =
    user_prompt
      .split("\n")
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? "";
  const collapsed = first_line.replace(/\s+/g, " ");
  if (collapsed.length <= max_topic_title_length) return collapsed;
  return collapsed.slice(0, max_topic_title_length).trimEnd() + "…";
}

// Stores the model's reply and parks the turn in "ready_to_reveal": the reply is cached but
// stays hidden until the user clicks "Show me" (see planning/thinking_time.md).
export async function store_reply_awaiting_reveal(
  topic_id: string,
  turn_id: string,
  soki_reply: string,
): Promise<void> {
  await mutate_topic(topic_id, (topic) => {
    const turn = topic.turns.find((candidate) => candidate.turn_id === turn_id);
    if (turn) {
      turn.soki_reply = soki_reply;
      turn.turn_status = "ready_to_reveal";
    }
  });
}

// The reveal commit point: flips a parked reply to "complete" so it enters the conversation
// history. Guarded so a double reveal is a no-op and only a parked turn can be revealed.
export async function mark_turn_revealed(topic_id: string, turn_id: string): Promise<void> {
  await mutate_topic(topic_id, (topic) => {
    const turn = topic.turns.find((candidate) => candidate.turn_id === turn_id);
    if (turn && turn.turn_status === "ready_to_reveal") {
      turn.turn_status = "complete";
    }
  });
}

export function read_active_topic_pointer(): string | null {
  return window.localStorage.getItem(active_topic_pointer_storage_key);
}

export function set_active_topic_pointer(topic_id: string): void {
  window.localStorage.setItem(active_topic_pointer_storage_key, topic_id);
}

export function clear_active_topic_pointer(): void {
  window.localStorage.removeItem(active_topic_pointer_storage_key);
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

async function mutate_topic(
  topic_id: string,
  change: (topic: Stored_topic) => void,
): Promise<void> {
  const database = await open_thinking_machines_database();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(topics_store_name, "readwrite");
      const store = transaction.objectStore(topics_store_name);
      const get_request = store.get(topic_id);
      get_request.onsuccess = () => {
        const topic = get_request.result as Stored_topic | undefined;
        if (topic) {
          change(topic);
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
