import type { Message_param } from "../anthropic/anthropic_types";
import {
  await_request,
  conversation_categories_store_name,
  conversations_by_category_index_name,
  conversations_by_user_index_name,
  conversations_store_name,
  open_thinking_machines_database,
  run_multi_store_write_transaction,
  run_write_transaction,
  tool_results_by_turn_index_name,
  tool_results_store_name,
} from "./indexed_db";
import { read_active_conversation_pointer } from "./session_state_store";

// Generous on purpose: the shelf row cuts the line to its own width and shows the whole of it on hover, so the stored line only needs a ceiling against a pasted document as the first line.
const max_first_prompt_line_length = 300;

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
  first_prompt_line: string;
  created_at: string;
  // Rendered once at creation and static thereafter: a later intent change leaves the opening recording the original selection.
  conversation_opening: Message_param;
  turns: Stored_turn[];
  // The sort fields, written together by sort_conversation. category_id is present exactly while the conversation has a category, which is what the by_category index relies on.
  title?: string;
  summary?: string;
  category_id?: string;
  sorted_at?: string;
}

export interface Sort_fields {
  title: string;
  summary: string;
  category_id: string;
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
    first_prompt_line: "",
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

// Creation order, oldest first; callers order further. The index hands back the user's records in primary-key order, so the sort restores creation order.
export async function read_conversations_for_user(user_id: string): Promise<Stored_conversation[]> {
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(conversations_store_name, "readonly");
    const index = transaction.objectStore(conversations_store_name).index(conversations_by_user_index_name);
    const conversations = await await_request(index.getAll(user_id) as IDBRequest<Stored_conversation[]>);
    return conversations.sort(compare_by_created_at);
  } finally {
    database.close();
  }
}

export async function count_conversations_for_user(user_id: string): Promise<number> {
  const database = await open_thinking_machines_database();
  try {
    const transaction = database.transaction(conversations_store_name, "readonly");
    const index = transaction.objectStore(conversations_store_name).index(conversations_by_user_index_name);
    return await await_request(index.count(user_id));
  } finally {
    database.close();
  }
}

export function compare_by_created_at(first: { created_at: string }, second: { created_at: string }): number {
  if (first.created_at < second.created_at) return -1;
  if (first.created_at > second.created_at) return 1;
  return 0;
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
    if (!conversation.first_prompt_line && turn.user_prompt.trim()) {
      conversation.first_prompt_line = derive_first_prompt_line(turn.user_prompt);
    }
    conversation.turns.push(turn);
  });
}

export function derive_first_prompt_line(user_prompt: string): string {
  const first_line =
    user_prompt
      .split("\n")
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? "";
  const collapsed = first_line.replace(/\s+/g, " ");
  if (collapsed.length <= max_first_prompt_line_length) return collapsed;
  return collapsed.slice(0, max_first_prompt_line_length).trimEnd() + "…";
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

export async function sort_conversation(conversation_id: string, sort_fields: Sort_fields): Promise<void> {
  await write_across_stores([conversations_store_name, conversation_categories_store_name], (transaction) => {
    const conversations = transaction.objectStore(conversations_store_name);
    const previous_category_ids = new Set<string>();
    mutate_conversations_in_transaction(
      conversations,
      [conversation_id],
      (conversation) => {
        if (conversation.category_id) previous_category_ids.add(conversation.category_id);
        conversation.title = sort_fields.title;
        conversation.summary = sort_fields.summary;
        conversation.category_id = sort_fields.category_id;
        conversation.sorted_at = new Date().toISOString();
      },
      () => delete_categories_left_empty(transaction, previous_category_ids, sort_fields.category_id),
    );
  });
}

// The category only; title and summary stay as they were.
export async function move_conversations(conversation_ids: string[], category_id: string): Promise<void> {
  await write_across_stores([conversations_store_name, conversation_categories_store_name], (transaction) => {
    const conversations = transaction.objectStore(conversations_store_name);
    const previous_category_ids = new Set<string>();
    mutate_conversations_in_transaction(
      conversations,
      conversation_ids,
      (conversation) => {
        if (conversation.category_id) previous_category_ids.add(conversation.category_id);
        conversation.category_id = category_id;
      },
      () => delete_categories_left_empty(transaction, previous_category_ids, category_id),
    );
  });
}

// The record, its tool_results rows, and the category it leaves empty, in one transaction across the three stores.
export async function delete_conversation(conversation_id: string): Promise<void> {
  await write_across_stores(
    [conversations_store_name, conversation_categories_store_name, tool_results_store_name],
    (transaction) => {
      const conversations = transaction.objectStore(conversations_store_name);
      const get_request = conversations.get(conversation_id);
      get_request.onsuccess = () => {
        const conversation = get_request.result as Stored_conversation | undefined;
        if (!conversation) return;
        conversations.delete(conversation_id);
        delete_tool_results_of_turns(
          transaction,
          conversation.turns.map((turn) => turn.turn_id),
        );
        const previous_category_ids = new Set(conversation.category_id ? [conversation.category_id] : []);
        delete_categories_left_empty(transaction, previous_category_ids);
      };
    },
  );
}

async function mutate_conversation(
  conversation_id: string,
  change: (conversation: Stored_conversation) => void,
): Promise<void> {
  await write_across_stores([conversations_store_name], (transaction) => {
    mutate_conversations_in_transaction(transaction.objectStore(conversations_store_name), [conversation_id], change);
  });
}

async function write_across_stores(
  store_names: string[],
  operate: (transaction: IDBTransaction) => void,
): Promise<void> {
  const database = await open_thinking_machines_database();
  try {
    await run_multi_store_write_transaction(database, store_names, operate);
  } finally {
    database.close();
  }
}

/**
 * Reads, changes, and writes back each conversation in turn, one get-then-put after the other, all inside the open transaction.
 * A conversation that does not exist is skipped. The follow-up runs once the last put has been issued, so requests it issues execute after every write.
 */
function mutate_conversations_in_transaction(
  conversations: IDBObjectStore,
  conversation_ids: string[],
  change: (conversation: Stored_conversation) => void,
  after_all_writes: () => void = () => {},
): void {
  const remaining_ids = [...conversation_ids];
  const mutate_next = (): void => {
    const conversation_id = remaining_ids.shift();
    if (conversation_id === undefined) {
      after_all_writes();
      return;
    }
    const get_request = conversations.get(conversation_id);
    get_request.onsuccess = () => {
      const conversation = get_request.result as Stored_conversation | undefined;
      if (conversation) {
        change(conversation);
        conversations.put(conversation);
      }
      mutate_next();
    };
  };
  mutate_next();
}

// The emptied-category rule. Issued after the conversations' own writes, so each count on the by_category index sees the new state; a category with no conversation left is deleted in the same transaction. The kept category is the one the conversations moved into and is never counted.
function delete_categories_left_empty(
  transaction: IDBTransaction,
  previous_category_ids: Set<string>,
  kept_category_id?: string,
): void {
  const by_category = transaction.objectStore(conversations_store_name).index(conversations_by_category_index_name);
  const conversation_categories = transaction.objectStore(conversation_categories_store_name);
  for (const category_id of previous_category_ids) {
    if (category_id === kept_category_id) continue;
    const count_request = by_category.count(IDBKeyRange.only(category_id));
    count_request.onsuccess = () => {
      if (count_request.result === 0) conversation_categories.delete(category_id);
    };
  }
}

function delete_tool_results_of_turns(transaction: IDBTransaction, turn_ids: string[]): void {
  const tool_results = transaction.objectStore(tool_results_store_name);
  const by_turn = tool_results.index(tool_results_by_turn_index_name);
  for (const turn_id of turn_ids) {
    const keys_request = by_turn.getAllKeys(IDBKeyRange.only(turn_id));
    keys_request.onsuccess = () => {
      for (const key of keys_request.result) tool_results.delete(key);
    };
  }
}
