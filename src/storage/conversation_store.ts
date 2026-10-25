import type { Message_param } from "../anthropic/anthropic_types";
import type { Cache_TTL } from "./technical_config_storage";
import {
  conversation_categories_store_name,
  conversations_by_category_index_name,
  conversations_store_name,
  tool_results_by_turn_index_name,
  tool_results_store_name,
} from "./indexed_db";
import {
  mutate_record,
  put_record,
  read_all_records,
  read_record,
  run_storage_transaction,
  run_storage_transaction_steps,
  type Record_change_answer,
  type Storage_transaction_handle,
  type Storage_transaction_step,
} from "./seam/database_seam";
import {
  expect_array,
  expect_non_empty_string,
  expect_object,
  expect_one_of,
  expect_optional_non_empty_string,
  expect_optional_number,
  expect_optional_string,
  expect_string,
  join_field_path,
  type Record_validator,
} from "./seam/record_validation";
import { read_active_conversation_id } from "./active_conversation_id_store";
import { remove_unsent_prompt } from "./unsent_prompt_store";

export interface Stored_turn {
  turn_id: string;
  intent_id: string;
  user_prompt: string;
  turn_status: "ready_to_reveal" | "complete";
  created_at: string;
  // The verbatim wire transcript this turn contributes — the user's message plus everything exchanged with the model — and the terminal response's own id. Read during replay, the tool-result side table join, and the UI's transcript-derived rendering.
  messages: Message_param[];
  message_id: string;
  // The size of the request that produced the reply, in tokens, as the server reported it in the terminal response's usage. Read to place the context window marks (crossed_context_window_mark). Absent when the response carried no usage, and on a turn stored without it.
  request_tokens?: number;
  // The cache TTL the turn's request was sent with, the length of the cache entry it wrote or refreshed. Read by the cache clock (read_last_send). Absent on a turn sent without caching, and on a turn stored before the field existed.
  cache_TTL?: Cache_TTL;
  // The person's bookmark on this page: one star, in one of the star colours, or none. The person's alone; Otis sees nothing of it. Written by set_turn_star.
  star?: Star_colour;
}

// The colours a star can have, yellow first as the default the picker starts on.
export const star_colours = ["yellow", "red", "green", "blue", "purple", "grey"] as const;
export type Star_colour = (typeof star_colours)[number];

// The values a conversation runs with, chosen while it has no turns and fixed from the first turn on.
export interface Conversation_settings {
  // The model id. Resolved where it is read: a selectable id is used as it is, any other string reads as the app's selected model, so a retired model never halts the conversation that used it.
  model: string;
}

export interface Stored_conversation {
  conversation_id: string;
  intent_id: string;
  created_at: string;
  // Rendered once at creation and static thereafter: a later intent change leaves the opening recording the original selection.
  conversation_opening: Message_param;
  settings: Conversation_settings;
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

const turn_statuses: readonly Stored_turn["turn_status"][] = ["ready_to_reveal", "complete"];
const cache_TTLs: readonly Cache_TTL[] = ["5m", "1h"];

export const validate_stored_turn: Record_validator<Stored_turn> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  const request_tokens = expect_optional_number(
    record.request_tokens,
    join_field_path(field_path_prefix, "request_tokens"),
  );
  const cache_TTL =
    record.cache_TTL === undefined
      ? undefined
      : expect_one_of(record.cache_TTL, cache_TTLs, join_field_path(field_path_prefix, "cache_TTL"));
  const star =
    record.star === undefined
      ? undefined
      : expect_one_of(record.star, star_colours, join_field_path(field_path_prefix, "star"));
  return {
    turn_id: expect_non_empty_string(record.turn_id, join_field_path(field_path_prefix, "turn_id")),
    intent_id: expect_non_empty_string(record.intent_id, join_field_path(field_path_prefix, "intent_id")),
    user_prompt: expect_string(record.user_prompt, join_field_path(field_path_prefix, "user_prompt")),
    turn_status: expect_one_of(record.turn_status, turn_statuses, join_field_path(field_path_prefix, "turn_status")),
    created_at: expect_non_empty_string(record.created_at, join_field_path(field_path_prefix, "created_at")),
    messages: expect_array(record.messages, join_field_path(field_path_prefix, "messages")) as Message_param[],
    message_id: expect_string(record.message_id, join_field_path(field_path_prefix, "message_id")),
    // Added only when the stored turn carries it, for the reason validate_stored_conversation gives for its optional fields.
    ...(request_tokens === undefined ? {} : { request_tokens }),
    ...(cache_TTL === undefined ? {} : { cache_TTL }),
    ...(star === undefined ? {} : { star }),
  };
};

export const validate_conversation_settings: Record_validator<Conversation_settings> = (value, field_path_prefix = "") => {
  const record = expect_object(value, field_path_prefix === "" ? "record" : field_path_prefix);
  return {
    model: expect_non_empty_string(record.model, join_field_path(field_path_prefix, "model")),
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
    intent_id: expect_non_empty_string(record.intent_id, join_field_path(field_path_prefix, "intent_id")),
    created_at: expect_non_empty_string(record.created_at, join_field_path(field_path_prefix, "created_at")),
    conversation_opening: expect_object(
      record.conversation_opening,
      join_field_path(field_path_prefix, "conversation_opening"),
    ) as unknown as Message_param,
    settings: validate_conversation_settings(record.settings, join_field_path(field_path_prefix, "settings")),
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
  intent_id: string;
  conversation_opening: Message_param;
  settings: Conversation_settings;
}): Promise<Stored_conversation> {
  const conversation: Stored_conversation = {
    conversation_id: parts.conversation_id,
    intent_id: parts.intent_id,
    created_at: new Date().toISOString(),
    conversation_opening: parts.conversation_opening,
    settings: parts.settings,
    turns: [],
  };
  await put_record({
    store_name: conversations_store_name,
    record: conversation,
    validate: validate_stored_conversation,
  });
  return conversation;
}

// Creation order, oldest first; callers order further. The store hands back its records in primary-key order, and the primary keys are random UUIDs, so the sort produces creation order.
export async function read_all_conversations(): Promise<Stored_conversation[]> {
  const conversations = await read_all_records({
    store_name: conversations_store_name,
    validate: validate_stored_conversation,
  });
  return conversations.sort(compare_by_created_at);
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
  const active_conversation_id = read_active_conversation_id();
  return active_conversation_id ? read_conversation_by_id(active_conversation_id) : null;
}

export async function update_conversation_intent(conversation_id: string, intent_id: string): Promise<void> {
  await mutate_conversation(conversation_id, "update_conversation_intent", (conversation) => {
    conversation.intent_id = intent_id;
    return "changed";
  });
}

// The person's star on a page: a colour sets it, null takes it away. One star per turn, so setting replaces.
export async function set_turn_star(conversation_id: string, turn_id: string, star: Star_colour | null): Promise<void> {
  await mutate_conversation(conversation_id, "set_turn_star", (conversation) => {
    const turn = find_turn(conversation, turn_id, "set_turn_star");
    if (star === null) delete turn.star;
    else turn.star = star;
    return "changed";
  });
}

// Written while the conversation has no turns: the model control offers the change only then, and the store records what it is told.
export async function update_conversation_settings(
  conversation_id: string,
  settings: Conversation_settings,
): Promise<void> {
  await mutate_conversation(conversation_id, "update_conversation_settings", (conversation) => {
    conversation.settings = settings;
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
  // Set inside the transaction, where the record is still there to read; the unsent prompt is removed only after the transaction has resolved, and only when a record existed to delete.
  let conversation_deleted = false;
  await run_storage_transaction({
    store_names: [conversations_store_name, conversation_categories_store_name, tool_results_store_name],
    operate: (handle) => {
      handle.get_record({
        store_name: conversations_store_name,
        key: conversation_id,
        validate: validate_stored_conversation,
        receive_record: (conversation) => {
          if (!conversation) return;
          conversation_deleted = true;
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
  if (conversation_deleted) {
    remove_unsent_prompt(conversation_id);
  }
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
