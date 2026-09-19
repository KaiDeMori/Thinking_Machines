import type { Message_param } from "../anthropic/anthropic_types";
import {
  await_request,
  open_thinking_machines_database,
  run_write_transaction,
  topics_created_at_index_name,
  topics_store_name,
} from "./indexed_db";
import { read_active_topic_pointer } from "./session_state_store";

// Generous on purpose: the shelf row cuts the title to its own width and shows the whole of it on hover, so the stored title only needs a ceiling against a pasted document as the first line.
const max_topic_title_length = 300;

// The tier-1 (request-level) failures share one shape; only their discriminant differs.
interface Stored_request_failure_fields {
  http_status?: number;
  error_type?: string;
  message: string;
  request_id?: string;
}

// The persisted discriminant of a resolved failure — a loose-string mirror of the reply-outcome failures recognized elsewhere, minus the entries (they live in the tool_results side table) and minus the reply text (recovered from the transcript at render time). The renderer derives every notice and background line from this; no rendered text is stored.
export type Stored_reply_status =
  | { status: "reply_truncated"; output_tokens?: number }
  | { status: "reply_empty"; content_block_types: string[] }
  | { status: "refused"; category?: string; explanation?: string }
  | { status: "context_exhausted" }
  | { status: "tool_rounds_exhausted"; round_limit: number }
  | { status: "send_attempts_exhausted"; attempt_limit: number }
  | ({
      status: "request_unreachable" | "access_rejected" | "provider_transient" | "request_invalid";
    } & Stored_request_failure_fields);

export interface Stored_turn {
  turn_id: string;
  intent_id: string;
  user_prompt: string;
  turn_status: "awaiting_reply" | "ready_to_reveal" | "complete";
  created_at: string;
  // How often this turn's request has been sent; absent before the first send. Recorded before the request leaves, so an interruption mid-flight still counts.
  send_attempt_count?: number;
  resolved_status?: Stored_reply_status;
  // The verbatim wire transcript this turn contributes — the user's message plus everything exchanged with the model — and the terminal response's own id. Absent while the turn is awaiting_reply. Read during replay, the tool-result side table join, and the UI's transcript-derived rendering.
  messages?: Message_param[];
  message_id?: string | null;
}

export interface Stored_topic {
  topic_id: string;
  user_id: string;
  intent_id: string;
  description: string;
  created_at: string;
  // Rendered once at creation and static thereafter: a later intent change leaves the opening recording the original selection.
  topic_opening: Message_param;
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
    turn_status: "awaiting_reply",
    created_at: new Date().toISOString(),
  };
}

export async function create_topic(parts: {
  topic_id: string;
  user_id: string;
  intent_id: string;
  topic_opening: Message_param;
}): Promise<Stored_topic> {
  const topic: Stored_topic = {
    topic_id: parts.topic_id,
    user_id: parts.user_id,
    intent_id: parts.intent_id,
    description: "",
    created_at: new Date().toISOString(),
    topic_opening: parts.topic_opening,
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
  parts: {
    messages: Message_param[];
    message_id: string | null;
  },
): Promise<void> {
  await mutate_topic(topic_id, (topic) => {
    const turn = topic.turns.find((candidate) => candidate.turn_id === turn_id);
    if (turn) {
      turn.messages = parts.messages;
      turn.message_id = parts.message_id;
      turn.turn_status = "ready_to_reveal";
    }
  });
}

// A turn that resolved to a failure state persists straight to `complete` — never `ready_to_reveal` — so it skips the deferred reveal and never re-runs on reload. The reply text, partial or not, is recovered from the transcript at render time; the discriminant and its payload ride resolved_status.
export async function store_resolved_failure(
  topic_id: string,
  turn_id: string,
  parts: {
    resolved_status: Stored_reply_status;
    messages: Message_param[];
    message_id: string | null;
  },
): Promise<void> {
  await mutate_topic(topic_id, (topic) => {
    const turn = topic.turns.find((candidate) => candidate.turn_id === turn_id);
    if (turn) {
      turn.resolved_status = parts.resolved_status;
      turn.messages = parts.messages;
      turn.message_id = parts.message_id;
      turn.turn_status = "complete";
    }
  });
}

/**
 * Increments and persists the turn's send-attempt count, returning the new value. Persisting
 * happens before the request leaves, so a page interruption mid-flight still counts the attempt
 * and the cap cannot be dodged by never finishing one.
 */
export async function record_send_attempt(topic_id: string, turn_id: string): Promise<number> {
  let recorded_attempt_count = 0;
  await mutate_topic(topic_id, (topic) => {
    const turn = topic.turns.find((candidate) => candidate.turn_id === turn_id);
    if (turn) {
      recorded_attempt_count = (turn.send_attempt_count ?? 0) + 1;
      turn.send_attempt_count = recorded_attempt_count;
    }
  });
  return recorded_attempt_count;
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
