import {
  await_request,
  open_thinking_machines_database,
  run_write_transaction,
  topics_created_at_index_name,
  topics_store_name,
} from "./indexed_db";
import { read_active_topic_pointer } from "./session_state_store";

const max_topic_title_length = 60;

// Mirrors Tool_entry_result in anthropic_client_seam.ts.
export type Stored_tool_entry_result =
  | { outcome: "ok"; record: Record<string, unknown> }
  | { outcome: "error"; status?: string; detail?: string };

export interface Stored_tool_entry {
  tool_name: string;
  call_input: unknown;
  result: Stored_tool_entry_result;
}

export interface Stored_turn {
  turn_id: string;
  intent_id: string;
  user_prompt: string;
  otis_reply: string | null;
  turn_status: "awaiting_reply" | "ready_to_reveal" | "complete";
  created_at: string;
  tool_entries?: Stored_tool_entry[];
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
    otis_reply: null,
    turn_status: "awaiting_reply",
    created_at: new Date().toISOString(),
    tool_entries: [],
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
    if (!topic.description && turn.user_prompt.trim()) {
      topic.description = derive_topic_title(turn.user_prompt);
    }
    topic.turns.push(turn);
  });
}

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

export async function store_reply_awaiting_reveal(
  topic_id: string,
  turn_id: string,
  otis_reply: string,
  tool_entries: Stored_tool_entry[] = [],
): Promise<void> {
  await mutate_topic(topic_id, (topic) => {
    const turn = topic.turns.find((candidate) => candidate.turn_id === turn_id);
    if (turn) {
      turn.otis_reply = otis_reply;
      turn.tool_entries = tool_entries;
      turn.turn_status = "ready_to_reveal";
    }
  });
}

export async function mark_turn_revealed(topic_id: string, turn_id: string): Promise<void> {
  await mutate_topic(topic_id, (topic) => {
    const turn = topic.turns.find((candidate) => candidate.turn_id === turn_id);
    if (turn && turn.turn_status === "ready_to_reveal") {
      turn.turn_status = "complete";
    }
  });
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
