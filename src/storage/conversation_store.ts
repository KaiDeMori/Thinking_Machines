import type { Message_param } from "../anthropic/anthropic_types";
import {
  conversation_categories_store_name,
  conversations_by_category_index_name,
  conversations_by_user_index_name,
  conversations_store_name,
  tool_results_by_turn_index_name,
  tool_results_store_name,
} from "./indexed_db";
import {
  count_records_by_index_key,
  mutate_record,
  put_record,
  read_record,
  read_records_by_index_key,
  run_storage_transaction,
  run_storage_transaction_steps,
  type Record_change_answer,
  type Storage_transaction_handle,
  type Storage_transaction_step,
} from "./seam/database_seam";
import {
  expect_array,
  expect_non_empty_string,
  expect_number,
  expect_object,
  expect_one_of,
  expect_optional_array,
  expect_optional_non_empty_string,
  expect_optional_number,
  expect_optional_string,
  expect_string,
  expectation_allowing_absence,
  expectation_allowing_null,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";
import { read_active_conversation_pointer } from "./session_state_store";
import { remove_unsent_prompt } from "./unsent_prompt_store";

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
  // Read and rendered through chat_notice_for; nothing writes this discriminant.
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
  // How often the turn's request was sent. Read and never written.
  send_attempt_count?: number;
  resolved_status?: Stored_reply_status;
  // The verbatim wire transcript this turn contributes — the user's message plus everything exchanged with the model — and the terminal response's own id. Absent only on an awaiting_reply turn, a status that is read and never written; the Conversation page removes such turns when it opens their conversation. Read during replay, the tool-result side table join, and the UI's transcript-derived rendering.
  messages?: Message_param[];
  message_id?: string | null;
}

export interface Stored_conversation {
  conversation_id: string;
  user_id: string;
  intent_id: string;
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

const turn_statuses: readonly Stored_turn["turn_status"][] = ["awaiting_reply", "ready_to_reveal", "complete"];

const stored_reply_statuses: readonly Stored_reply_status["status"][] = [
  "reply_truncated",
  "reply_empty",
  "refused",
  "context_exhausted",
  "tool_rounds_exhausted",
  "send_attempts_exhausted",
  "request_unreachable",
  "access_rejected",
  "provider_transient",
  "request_invalid",
];

export const validate_stored_reply_status: Record_validator<Stored_reply_status> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const status = expect_one_of(record.status, stored_reply_statuses, join_field_path(field_path_prefix, "status"));
  switch (status) {
    case "reply_truncated": {
      const output_tokens = expect_optional_number(
        record.output_tokens,
        join_field_path(field_path_prefix, "output_tokens"),
      );
      return { status, ...(output_tokens === undefined ? {} : { output_tokens }) };
    }
    case "reply_empty": {
      const content_block_types_path = join_field_path(field_path_prefix, "content_block_types");
      return {
        status,
        content_block_types: expect_array(record.content_block_types, content_block_types_path).map(
          (entry, index) => expect_string(entry, `${content_block_types_path}[${index}]`),
        ),
      };
    }
    case "refused": {
      const category = expect_optional_string(record.category, join_field_path(field_path_prefix, "category"));
      const explanation = expect_optional_string(record.explanation, join_field_path(field_path_prefix, "explanation"));
      return {
        status,
        ...(category === undefined ? {} : { category }),
        ...(explanation === undefined ? {} : { explanation }),
      };
    }
    case "context_exhausted":
      return { status };
    case "tool_rounds_exhausted":
      return { status, round_limit: expect_number(record.round_limit, join_field_path(field_path_prefix, "round_limit")) };
    case "send_attempts_exhausted":
      return {
        status,
        attempt_limit: expect_number(record.attempt_limit, join_field_path(field_path_prefix, "attempt_limit")),
      };
    default: {
      const http_status = expect_optional_number(record.http_status, join_field_path(field_path_prefix, "http_status"));
      const error_type = expect_optional_string(record.error_type, join_field_path(field_path_prefix, "error_type"));
      const request_id = expect_optional_string(record.request_id, join_field_path(field_path_prefix, "request_id"));
      return {
        status,
        ...(http_status === undefined ? {} : { http_status }),
        ...(error_type === undefined ? {} : { error_type }),
        message: expect_string(record.message, join_field_path(field_path_prefix, "message")),
        ...(request_id === undefined ? {} : { request_id }),
      };
    }
  }
};

export const validate_stored_turn: Record_validator<Stored_turn> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const send_attempt_count = expect_optional_number(
    record.send_attempt_count,
    join_field_path(field_path_prefix, "send_attempt_count"),
  );
  const resolved_status = expectation_allowing_absence(validate_stored_reply_status)(
    record.resolved_status,
    join_field_path(field_path_prefix, "resolved_status"),
  );
  const messages = expect_optional_array(record.messages, join_field_path(field_path_prefix, "messages")) as
    | Message_param[]
    | undefined;
  const message_id = expectation_allowing_absence(expectation_allowing_null(expect_string))(
    record.message_id,
    join_field_path(field_path_prefix, "message_id"),
  );
  return {
    turn_id: expect_non_empty_string(record.turn_id, join_field_path(field_path_prefix, "turn_id")),
    intent_id: expect_non_empty_string(record.intent_id, join_field_path(field_path_prefix, "intent_id")),
    user_prompt: expect_string(record.user_prompt, join_field_path(field_path_prefix, "user_prompt")),
    turn_status: expect_one_of(record.turn_status, turn_statuses, join_field_path(field_path_prefix, "turn_status")),
    created_at: expect_non_empty_string(record.created_at, join_field_path(field_path_prefix, "created_at")),
    // An optional field is added only when the stored record carries it: the seam's mutate puts the object this function builds, so a key written here holding undefined would become an own property of the stored record and would change the persisted shape on every write.
    ...(send_attempt_count === undefined ? {} : { send_attempt_count }),
    ...(resolved_status === undefined ? {} : { resolved_status }),
    ...(messages === undefined ? {} : { messages }),
    ...(message_id === undefined ? {} : { message_id }),
  };
};

export const validate_stored_conversation: Record_validator<Stored_conversation> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const turns_path = join_field_path(field_path_prefix, "turns");
  const title = expect_optional_string(record.title, join_field_path(field_path_prefix, "title"));
  const summary = expect_optional_string(record.summary, join_field_path(field_path_prefix, "summary"));
  const category_id = expect_optional_non_empty_string(
    record.category_id,
    join_field_path(field_path_prefix, "category_id"),
  );
  const sorted_at = expect_optional_string(record.sorted_at, join_field_path(field_path_prefix, "sorted_at"));
  return {
    conversation_id: expect_non_empty_string(
      record.conversation_id,
      join_field_path(field_path_prefix, "conversation_id"),
    ),
    user_id: expect_non_empty_string(record.user_id, join_field_path(field_path_prefix, "user_id")),
    intent_id: expect_non_empty_string(record.intent_id, join_field_path(field_path_prefix, "intent_id")),
    created_at: expect_non_empty_string(record.created_at, join_field_path(field_path_prefix, "created_at")),
    conversation_opening: expect_object(
      record.conversation_opening,
      join_field_path(field_path_prefix, "conversation_opening"),
    ) as unknown as Message_param,
    turns: expect_array(record.turns, turns_path).map((turn, index) => validate_stored_turn(turn, `${turns_path}[${index}]`)),
    // An optional field is added only when the stored record carries it: the seam's mutate puts the object this function builds, so a key written here holding undefined would become an own property of the stored record and would change the persisted shape on every write.
    ...(title === undefined ? {} : { title }),
    ...(summary === undefined ? {} : { summary }),
    ...(category_id === undefined ? {} : { category_id }),
    ...(sorted_at === undefined ? {} : { sorted_at }),
  };
};

export class Conversation_absent_error extends Error {
  readonly conversation_id: string;

  constructor(parts: { conversation_id: string; operation: string }) {
    super(
      `The conversation "${parts.conversation_id}" is no longer in storage, so ${parts.operation} wrote nothing.`,
    );
    this.name = "Conversation_absent_error";
    this.conversation_id = parts.conversation_id;
  }
}

export class Turn_absent_error extends Error {
  readonly conversation_id: string;
  readonly turn_id: string;

  constructor(parts: { conversation_id: string; turn_id: string; operation: string }) {
    super(
      `The turn "${parts.turn_id}" is no longer in the conversation "${parts.conversation_id}", so ${parts.operation} wrote nothing.`,
    );
    this.name = "Turn_absent_error";
    this.conversation_id = parts.conversation_id;
    this.turn_id = parts.turn_id;
  }
}

async function mutate_conversation(
  conversation_id: string,
  operation: string,
  change: (conversation: Stored_conversation) => Record_change_answer,
): Promise<void> {
  const outcome = await mutate_record({
    store_name: conversations_store_name,
    key: conversation_id,
    validate: validate_stored_conversation,
    change,
  });
  if (outcome === "absent") throw new Conversation_absent_error({ conversation_id, operation });
}

function find_turn(conversation: Stored_conversation, turn_id: string, operation: string): Stored_turn {
  const turn = conversation.turns.find((candidate) => candidate.turn_id === turn_id);
  if (!turn) {
    throw new Turn_absent_error({ conversation_id: conversation.conversation_id, turn_id, operation });
  }
  return turn;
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
    created_at: new Date().toISOString(),
    conversation_opening: parts.conversation_opening,
    turns: [],
  };
  await put_record({
    store_name: conversations_store_name,
    record: conversation,
    validate: validate_stored_conversation,
  });
  return conversation;
}

// Creation order, oldest first; callers order further. The index hands back the user's records in primary-key order, so the sort restores creation order.
export async function read_conversations_for_user(user_id: string): Promise<Stored_conversation[]> {
  const conversations = await read_records_by_index_key({
    store_name: conversations_store_name,
    index_name: conversations_by_user_index_name,
    index_key: user_id,
    validate: validate_stored_conversation,
  });
  return conversations.sort(compare_by_created_at);
}

export async function count_conversations_for_user(user_id: string): Promise<number> {
  return count_records_by_index_key({
    store_name: conversations_store_name,
    index_name: conversations_by_user_index_name,
    index_key: user_id,
  });
}

export function compare_by_created_at(first: { created_at: string }, second: { created_at: string }): number {
  if (first.created_at < second.created_at) return -1;
  if (first.created_at > second.created_at) return 1;
  return 0;
}

export async function read_conversation_by_id(conversation_id: string): Promise<Stored_conversation | null> {
  return read_record({
    store_name: conversations_store_name,
    key: conversation_id,
    validate: validate_stored_conversation,
  });
}

export async function read_active_conversation(): Promise<Stored_conversation | null> {
  const active_conversation_id = read_active_conversation_pointer();
  return active_conversation_id ? read_conversation_by_id(active_conversation_id) : null;
}

export async function update_conversation_intent(conversation_id: string, intent_id: string): Promise<void> {
  await mutate_conversation(conversation_id, "update_conversation_intent", (conversation) => {
    conversation.intent_id = intent_id;
    return "changed";
  });
}

export function append_turn_step(conversation_id: string, turn: Stored_turn): Storage_transaction_step {
  return (handle, continue_with) => {
    handle.mutate_record({
      store_name: conversations_store_name,
      key: conversation_id,
      validate: validate_stored_conversation,
      change: (conversation) => {
        conversation.turns.push(turn);
        return "changed";
      },
      receive_outcome: (outcome) => {
        if (outcome === "absent") {
          throw new Conversation_absent_error({ conversation_id, operation: "append_turn_step" });
        }
        continue_with();
      },
    });
  };
}

export async function mark_turn_revealed(conversation_id: string, turn_id: string): Promise<void> {
  await mutate_conversation(conversation_id, "mark_turn_revealed", (conversation) => {
    const turn = find_turn(conversation, turn_id, "mark_turn_revealed");
    if (turn.turn_status !== "ready_to_reveal") return "unchanged";
    turn.turn_status = "complete";
    return "changed";
  });
}

export function sort_conversation_step(
  conversation_id: string,
  sort_fields: Sort_fields,
  sorted_at: string,
): Storage_transaction_step {
  return (handle, continue_with) => {
    const previous_category_ids = new Set<string>();
    handle.mutate_record({
      store_name: conversations_store_name,
      key: conversation_id,
      validate: validate_stored_conversation,
      change: (conversation) => {
        if (conversation.category_id) previous_category_ids.add(conversation.category_id);
        conversation.title = sort_fields.title;
        conversation.summary = sort_fields.summary;
        conversation.category_id = sort_fields.category_id;
        conversation.sorted_at = sorted_at;
        return "changed";
      },
      receive_outcome: (outcome) => {
        if (outcome === "absent") {
          throw new Conversation_absent_error({ conversation_id, operation: "sort_conversation" });
        }
        delete_categories_left_empty(handle, previous_category_ids, sort_fields.category_id, continue_with);
      },
    });
  };
}

export async function sort_conversation(conversation_id: string, sort_fields: Sort_fields): Promise<void> {
  await run_storage_transaction_steps({
    store_names: [conversations_store_name, conversation_categories_store_name],
    steps: [sort_conversation_step(conversation_id, sort_fields, new Date().toISOString())],
  });
}

// The category only; title and summary stay as they were.
export function move_conversations_step(conversation_ids: string[], category_id: string): Storage_transaction_step {
  return (handle, continue_with) => {
    const previous_category_ids = new Set<string>();
    const remaining_ids = [...conversation_ids];
    // Chained rather than issued together: the emptied-category counts have to be issued after the last conversation's put, and the chain is what puts them there.
    const mutate_next = (): void => {
      const conversation_id = remaining_ids.shift();
      if (conversation_id === undefined) {
        delete_categories_left_empty(handle, previous_category_ids, category_id, continue_with);
        return;
      }
      handle.mutate_record({
        store_name: conversations_store_name,
        key: conversation_id,
        validate: validate_stored_conversation,
        change: (conversation) => {
          if (conversation.category_id) previous_category_ids.add(conversation.category_id);
          conversation.category_id = category_id;
          return "changed";
        },
        receive_outcome: (outcome) => {
          if (outcome === "absent") {
            throw new Conversation_absent_error({ conversation_id, operation: "move_conversations" });
          }
          mutate_next();
        },
      });
    };
    mutate_next();
  };
}

export async function move_conversations(conversation_ids: string[], category_id: string): Promise<void> {
  await run_storage_transaction_steps({
    store_names: [conversations_store_name, conversation_categories_store_name],
    steps: [move_conversations_step(conversation_ids, category_id)],
  });
}

// The record, its tool_results rows, and the category it leaves empty, in one transaction across the three stores.
export async function delete_conversation(conversation_id: string): Promise<void> {
  // Captured inside the transaction, where the record is still there to read; the unsent prompt is removed only after the transaction has resolved, and only when a record existed to delete.
  let deleted_conversation_user_id: string | undefined;
  await run_storage_transaction({
    store_names: [conversations_store_name, conversation_categories_store_name, tool_results_store_name],
    operate: (handle) => {
      handle.get_record({
        store_name: conversations_store_name,
        key: conversation_id,
        validate: validate_stored_conversation,
        receive_record: (conversation) => {
          if (!conversation) return;
          deleted_conversation_user_id = conversation.user_id;
          handle.delete_record({ store_name: conversations_store_name, key: conversation_id });
          delete_tool_results_of_turns(
            handle,
            conversation.turns.map((turn) => turn.turn_id),
          );
          delete_categories_left_empty(
            handle,
            new Set(conversation.category_id ? [conversation.category_id] : []),
            undefined,
            () => {},
          );
        },
      });
    },
  });
  if (deleted_conversation_user_id !== undefined) {
    remove_unsent_prompt(deleted_conversation_user_id, conversation_id);
  }
}

// A turn stuck at `awaiting_reply` is one a reload or a crash interrupted before its reply was known and that nothing can resume, so it is dropped rather than shown. An absent conversation is not an error here: there is nothing to remove.
export async function remove_awaiting_reply_turns(conversation_id: string): Promise<void> {
  await run_storage_transaction({
    store_names: [conversations_store_name, tool_results_store_name],
    operate: (handle) => {
      const removed_turn_ids: string[] = [];
      handle.mutate_record<Stored_conversation>({
        store_name: conversations_store_name,
        key: conversation_id,
        validate: validate_stored_conversation,
        change: (conversation) => {
          const kept_turns: Stored_turn[] = [];
          for (const turn of conversation.turns) {
            if (turn.turn_status === "awaiting_reply") {
              removed_turn_ids.push(turn.turn_id);
            } else {
              kept_turns.push(turn);
            }
          }
          if (removed_turn_ids.length === 0) return "unchanged";
          conversation.turns = kept_turns;
          return "changed";
        },
        receive_outcome: () => {
          delete_tool_results_of_turns(handle, removed_turn_ids);
        },
      });
    },
  });
}

// The emptied-category rule. Issued after the conversations' own writes, so each count on the by_category index sees the new state; a category with no conversation left is deleted in the same transaction. The kept category is the one the conversations moved into and is never counted. Re-sorting a conversation into its current category leaves only the kept category in the set, which continues at once.
function delete_categories_left_empty(
  handle: Storage_transaction_handle,
  previous_category_ids: ReadonlySet<string>,
  kept_category_id: string | undefined,
  continue_with: () => void,
): void {
  const category_ids_to_check = new Set(previous_category_ids);
  if (kept_category_id !== undefined) category_ids_to_check.delete(kept_category_id);

  if (category_ids_to_check.size === 0) {
    continue_with();
    return;
  }

  let pending_checks = category_ids_to_check.size;
  for (const category_id of category_ids_to_check) {
    handle.count_records_by_index_key({
      store_name: conversations_store_name,
      index_name: conversations_by_category_index_name,
      index_key: category_id,
      receive_count: (count) => {
        if (count === 0) {
          handle.delete_record({ store_name: conversation_categories_store_name, key: category_id });
        }
        pending_checks -= 1;
        if (pending_checks === 0) continue_with();
      },
    });
  }
}

export function delete_tool_results_of_turns(handle: Storage_transaction_handle, turn_ids: string[]): void {
  for (const turn_id of turn_ids) {
    handle.get_primary_keys_by_index_key({
      store_name: tool_results_store_name,
      index_name: tool_results_by_turn_index_name,
      index_key: turn_id,
      receive_keys: (keys) => {
        for (const key of keys) handle.delete_record({ store_name: tool_results_store_name, key });
      },
    });
  }
}
