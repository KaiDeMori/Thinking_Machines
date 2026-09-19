import type { Message_param } from "../anthropic/anthropic_types";
import {
  await_request,
  open_thinking_machines_database,
  run_write_transaction,
  conversations_created_at_index_name,
  conversations_store_name,
} from "./indexed_db";
import { read_active_conversation_pointer } from "./session_state_store";

// Generous on purpose: the shelf row cuts the title to its own width and shows the whole of it on hover, so the stored title only needs a ceiling against a pasted document as the first line.
const max_conversation_description_length = 300;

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

export interface Stored_conversation {
  conversation_id: string;
  user_id: string;
  intent_id: string;
  description: string;
  created_at: string;
  // Rendered once at creation and static thereafter: a later intent change leaves the opening recording the original selection.
  conversation_opening: Message_param;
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

export async function create_conversation(parts: {
  conversation_id: string;
  user_id: string;
  intent_id: string;
  conversation_opening: Message_param;
}): Promise<Stored_conversation> {
  const conversation: Stored_conversation = {
    conversation_id: parts.conversation_id,
    user_id: parts.user_id,
    intent_id: parts.intent_id,
    description: "",
    created_at: new Date().toISOString(),
    conversation_opening: parts.conversation_opening,
    turns: [],
  };
  const database = await open_thinking_machines_database();
  try {
    await run_write_transaction(database, conversations_store_name, (store) => store.put(conversation));
  } finally {
    database.close();
  }
  return conversation;
}

export async function read_conversations_for_user(user_id: string): Promise<Stored_conversation[]> {
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(conversations_store_name, "readonly");
    const index = transaction.objectStore(conversations_store_name).index(conversations_created_at_index_name);
    const all_conversations = await await_request(index.getAll() as IDBRequest<Stored_conversation[]>);
    return all_conversations.filter((conversation) => conversation.user_id === user_id).reverse();
  } finally {
    database.close();
  }
}

export async function read_conversation_by_id(conversation_id: string): Promise<Stored_conversation | null> {
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(conversations_store_name, "readonly");
    const store = transaction.objectStore(conversations_store_name);
    const conversation = await await_request(
      store.get(conversation_id) as IDBRequest<Stored_conversation | undefined>,
    );
    return conversation ?? null;
  } finally {
    database.close();
  }
}

export async function read_active_conversation(): Promise<Stored_conversation | null> {
  const active_conversation_id = read_active_conversation_pointer();
  return active_conversation_id ? read_conversation_by_id(active_conversation_id) : null;
}

export async function update_conversation_intent(conversation_id: string, intent_id: string): Promise<void> {
  await mutate_conversation(conversation_id, (conversation) => {
    conversation.intent_id = intent_id;
  });
}

export async function append_turn_to_conversation(conversation_id: string, turn: Stored_turn): Promise<void> {
  await mutate_conversation(conversation_id, (conversation) => {
    if (!conversation.description && turn.user_prompt.trim()) {
      conversation.description = derive_conversation_description(turn.user_prompt);
    }
    conversation.turns.push(turn);
  });
}

export function derive_conversation_description(user_prompt: string): string {
  const first_line =
    user_prompt
      .split("\n")
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? "";
  const collapsed = first_line.replace(/\s+/g, " ");
  if (collapsed.length <= max_conversation_description_length) return collapsed;
  return collapsed.slice(0, max_conversation_description_length).trimEnd() + "…";
}

export async function store_reply_awaiting_reveal(
  conversation_id: string,
  turn_id: string,
  parts: {
    messages: Message_param[];
    message_id: string | null;
  },
): Promise<void> {
  await mutate_conversation(conversation_id, (conversation) => {
    const turn = conversation.turns.find((candidate) => candidate.turn_id === turn_id);
    if (turn) {
      turn.messages = parts.messages;
      turn.message_id = parts.message_id;
      turn.turn_status = "ready_to_reveal";
    }
  });
}

// A turn that resolved to a failure state persists straight to `complete` — never `ready_to_reveal` — so it skips the deferred reveal and never re-runs on reload. The reply text, partial or not, is recovered from the transcript at render time; the discriminant and its payload ride resolved_status.
export async function store_resolved_failure(
  conversation_id: string,
  turn_id: string,
  parts: {
    resolved_status: Stored_reply_status;
    messages: Message_param[];
    message_id: string | null;
  },
): Promise<void> {
  await mutate_conversation(conversation_id, (conversation) => {
    const turn = conversation.turns.find((candidate) => candidate.turn_id === turn_id);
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
export async function record_send_attempt(conversation_id: string, turn_id: string): Promise<number> {
  let recorded_attempt_count = 0;
  await mutate_conversation(conversation_id, (conversation) => {
    const turn = conversation.turns.find((candidate) => candidate.turn_id === turn_id);
    if (turn) {
      recorded_attempt_count = (turn.send_attempt_count ?? 0) + 1;
      turn.send_attempt_count = recorded_attempt_count;
    }
  });
  return recorded_attempt_count;
}

export async function mark_turn_revealed(conversation_id: string, turn_id: string): Promise<void> {
  await mutate_conversation(conversation_id, (conversation) => {
    const turn = conversation.turns.find((candidate) => candidate.turn_id === turn_id);
    if (turn && turn.turn_status === "ready_to_reveal") {
      turn.turn_status = "complete";
    }
  });
}

async function mutate_conversation(
  conversation_id: string,
  change: (conversation: Stored_conversation) => void,
): Promise<void> {
  const database = await open_thinking_machines_database();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(conversations_store_name, "readwrite");
      const store = transaction.objectStore(conversations_store_name);
      const get_request = store.get(conversation_id);
      get_request.onsuccess = () => {
        const conversation = get_request.result as Stored_conversation | undefined;
        if (conversation) {
          change(conversation);
          store.put(conversation);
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
