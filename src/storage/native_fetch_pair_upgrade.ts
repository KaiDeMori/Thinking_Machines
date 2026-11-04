import { web_fetch_native_tool, type Online_model_id } from "../anthropic/anthropic_models";
import type {
  Message_param,
  Tool_result_block_param,
  Tool_use_block_param,
  Web_fetch_tool_result_block,
} from "../anthropic/anthropic_types";
import { render_message_timestamp_block } from "../otis/message_timestamp";
import { interpret_web_fetch_tool_result, web_fetch_tool_name } from "../otis/web_fetch_tool";
import { validate_stored_conversation, type Stored_conversation } from "./conversation_store";
import {
  conversations_of_version_1_store_name,
  conversations_store_name,
  create_copy_store,
  create_object_stores,
  meetings_of_version_1_store_name,
  meetings_store_name,
  register_upgrade_handler,
  type Upgrade_handler,
} from "./indexed_db";
import { validate_stored_meeting, type Stored_meeting } from "./meeting_store";
import { run_upgrade_step, type Storage_transaction_handle, type Storage_transaction_step } from "./seam/database_seam";
import { remove_entry } from "./seam/local_storage_seam";
import {
  expect_array,
  expect_non_empty_string,
  expect_object,
  expect_one_of,
  expect_string,
  expectation_allowing_absence,
  expectation_allowing_null,
  join_field_path,
  Record_validation_error,
  type Record_validator,
} from "./seam/record_validation";
import type { Prefixed_storage_identifier } from "./storage_prefix";
import { read_default_conversation_settings } from "./technical_config_storage";

// The upgrade handler of database version 2. Stored turns from before the custom web_fetch hold native fetch pairs, a server_tool_use block with the tool name web_fetch and its web_fetch_tool_result block, and the API rejects their replay beside the custom tool of that tool name (anthropic_experiments/old_transcript_beside_custom_web_fetch/). The handler moves every stored turn of every conversation and of the meeting once, and each native fetch pair becomes a custom fetch pair. In the same pass over each turn, the backfill adds the message timestamp block to the user message of every turn stored without it (add_missing_message_timestamp_block). The restore of a Backup runs the same move and the same backfill over the archive (move_native_fetch_pairs_of_record).
// Before the move, the conversation settings backfill gives every stored conversation without settings the model of the default conversation settings (backfill_conversation_settings), and the restore runs it over the archive first as well (backfill_conversation_settings_of_record). The handler also creates every object store the database lacks, and removes the usage record ledger.
const native_fetch_pair_upgrade_version = 2;

// The localStorage entry that held the usage records before the usage records store did. Nothing reads it; the archive step of version 2 drops it from an archive as this handler removes it from the browser.
export const usage_record_ledger_storage_key: Prefixed_storage_identifier = "otis_dio_usage_records";

type Message_role = Message_param["role"];
type Content_block = Exclude<Message_param["content"], string>[number];

const message_roles: readonly Message_role[] = ["user", "assistant"];
const web_fetch_tool_result_content_types = ["web_fetch_result", "web_fetch_tool_result_error"] as const;
const expect_optional_nullable_string = expectation_allowing_absence(expectation_allowing_null(expect_string));
// The opening tags of the message timestamp block and of the context window block, as render_message_timestamp_block and render_context_window_block write them.
const message_timestamp_opening_tag = "<message_timestamp>";
const context_window_opening_tag = "<context_window>";

// One block of an assistant message as the move reads it: a call of the native web_fetch, read into the tool_use block it becomes; a result of the native web_fetch, read into the tool_result block it becomes; or any other block, carried exactly as it stands, with the id of the server tool call it opens or answers when it is the call or the result of another server tool, such as web_search or code_execution.
type Read_block =
  | { kind: "native_fetch_call"; field_path: string; tool_use: Tool_use_block_param }
  | { kind: "native_fetch_result"; field_path: string; tool_result: Tool_result_block_param }
  | { kind: "other"; block: Content_block; opened_server_call_id: string | null; answered_server_call_id: string | null };

type Fetch_block = Exclude<Read_block, { kind: "other" }>;

// One stored message as the move reads it: the message, carried exactly as it stands when nothing of it moves, and the blocks of an assistant message whose content is an array of blocks. A user message and a message whose content is a string have no blocks here.
interface Read_message {
  message: Message_param;
  assistant_blocks: Read_block[] | null;
}

interface Record_with_moved_turns<Record_type> {
  record: Record_type;
  // Whether the move or the backfill changed a turn of the record.
  moved: boolean;
  // The record exactly as the store or the archive holds it, untouched by the move and the backfill: what the copy store receives.
  stored_record: unknown;
}

type Record_with_turns = { turns: Array<{ created_at: string; messages: Message_param[] }> };

// A store whose records hold turns, as the move and the backfill read it: its validator, the copy store the upgrade handler fills, and the words with which a failure describes a record in the message the notice shows: describe_record for a failure of the move or the backfill, which meets the record its validator read, and describe_stored_record for a failure of the validator, which meets the record as it is stored, null for a stored conversation without an id the validator reads.
interface Store_with_turns<Record_type extends Record_with_turns> {
  store_name: string;
  copy_store_name: string;
  validate: Record_validator<Record_type>;
  describe_record: (record: Record_type) => string;
  describe_stored_record: (stored_record: unknown) => string | null;
}

const conversations_with_turns: Store_with_turns<Stored_conversation> = {
  store_name: conversations_store_name,
  copy_store_name: conversations_of_version_1_store_name,
  validate: validate_stored_conversation,
  describe_record: (conversation) => `the conversation "${conversation.conversation_id}"`,
  describe_stored_record: (stored_record) => {
    const conversation_id = conversation_id_of_stored_record(stored_record);
    return conversation_id === null ? null : `the conversation "${conversation_id}"`;
  },
};

const meetings_with_turns: Store_with_turns<Stored_meeting> = {
  store_name: meetings_store_name,
  copy_store_name: meetings_of_version_1_store_name,
  validate: validate_stored_meeting,
  describe_record: () => "the meeting",
  describe_stored_record: () => "the meeting",
};

// The id of a stored conversation as its validator reads it, a string that is not empty, or null when the stored record holds none.
function conversation_id_of_stored_record(stored_record: unknown): string | null {
  if (typeof stored_record !== "object" || stored_record === null) return null;
  const { conversation_id } = stored_record as { conversation_id?: unknown };
  return typeof conversation_id === "string" && conversation_id !== "" ? conversation_id : null;
}

// Called once before the first open of the personal data database (src/main.ts).
export function install_native_fetch_pair_upgrade_handler(): void {
  register_upgrade_handler({ version: native_fetch_pair_upgrade_version, handler: native_fetch_pair_upgrade_handler });
}

/**
 * The move and the backfill of one record, shared by the upgrade handler of version 2 and the restore of a Backup (move_native_fetch_pairs_of_archived_state): a record of the conversations store or of the meetings store one of whose turns holds a native fetch pair, or a user message without the message timestamp block, comes back read through its validator with every turn moved and backfilled; every other record comes back exactly as it was given.
 * A record the move or the backfill cannot read throws its Record_validation_error, which describes the record.
 */
export function move_native_fetch_pairs_of_record(store_name: string, value: unknown): unknown {
  const reading = read_with_moved_turns_of_store(store_name, value);
  return reading !== null && reading.moved ? reading.record : value;
}

function read_with_moved_turns_of_store(
  store_name: string,
  value: unknown,
): Record_with_moved_turns<Record_with_turns> | null {
  if (store_name === conversations_store_name) return read_with_moved_turns(conversations_with_turns)(value);
  if (store_name === meetings_store_name) return read_with_moved_turns(meetings_with_turns)(value);
  return null;
}

// The stores are created first, on the version-change transaction the handler receives: every store the database lacks, then the copy stores. Every record is then read and put through the storage seam, the conversation settings backfill before the move, so the move reads every conversation with its settings and its copy store receives it so.
const native_fetch_pair_upgrade_handler: Upgrade_handler = (parts) => {
  create_object_stores(parts.upgrade_transaction.db);
  for (const store of [conversations_with_turns, meetings_with_turns]) {
    create_copy_store({
      upgrade_transaction: parts.upgrade_transaction,
      copy_store_name: store.copy_store_name,
      copied_store_name: store.store_name,
    });
  }
  run_upgrade_step({
    ...parts,
    step: (handle, continue_with) =>
      backfill_conversation_settings({
        handle,
        model: read_default_conversation_settings().model,
        continue_with: () =>
          move_native_fetch_pairs_step(handle, () => {
            remove_entry({ key: usage_record_ledger_storage_key });
            continue_with();
          }),
      }),
  });
};

// Puts every stored conversation without settings back with them, every other field exactly as the store holds it; a conversation with settings is not written. The conversation settings backfill changes nothing the copy store guards, since it only adds a field, and the Backup the update made holds the conversation as it was stored.
function backfill_conversation_settings(parts: {
  handle: Storage_transaction_handle;
  model: Online_model_id;
  continue_with: () => void;
}): void {
  const { handle, model } = parts;
  handle.get_all_records<Conversation_with_backfilled_settings>({
    store_name: conversations_store_name,
    validate: (value, field_path_prefix = "") => {
      const stored_record = with_backfilled_settings(value, model);
      validate_naming_the_record(conversations_with_turns, stored_record, field_path_prefix);
      return { stored_record, backfilled: stored_record !== value };
    },
    receive_records: (readings) => {
      for (const reading of readings) {
        if (!reading.backfilled) continue;
        handle.put_record<unknown>({
          store_name: conversations_store_name,
          record: reading.stored_record,
          validate: validate_stored_conversation,
        });
      }
      parts.continue_with();
    },
  });
}

interface Conversation_with_backfilled_settings {
  // The record as the store holds it, with the settings it lacked: what the conversation settings backfill puts back.
  stored_record: unknown;
  backfilled: boolean;
}

// A stored conversation without settings comes back with the model given, every other value exactly as it was given: a conversation with settings, and a value its validator refuses, which then halts as it would without the backfill.
function with_backfilled_settings(value: unknown, model: Online_model_id): unknown {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return value;
  if ((value as { settings?: unknown }).settings !== undefined) return value;
  return { ...value, settings: { model } };
}

/**
 * The conversation settings backfill of one archived record, for the restore of a Backup (backfill_conversation_settings_of_archived_state): a record of the conversations store without settings comes back with the model given, and every other record comes back exactly as it was given.
 */
export function backfill_conversation_settings_of_record(store_name: string, value: unknown, model: Online_model_id): unknown {
  return store_name === conversations_store_name ? with_backfilled_settings(value, model) : value;
}

// The conversations first, then the meeting, each store read whole before anything of it is put back.
const move_native_fetch_pairs_step: Storage_transaction_step = (handle, continue_with) => {
  move_turns_of_store({
    handle,
    store: conversations_with_turns,
    continue_with: () => move_turns_of_store({ handle, store: meetings_with_turns, continue_with }),
  });
};

// Reads every record of one store through its validator with every turn moved and backfilled. Each record one of whose turns changed goes, exactly as the store holds it once the conversation settings backfill ran, into the copy store, and then, changed, back into its own store, both through the same validator: once, whether the move, the backfill or both changed it. A record neither changed is not written.
function move_turns_of_store<Record_type extends Record_with_turns>(parts: {
  handle: Storage_transaction_handle;
  store: Store_with_turns<Record_type>;
  continue_with: () => void;
}): void {
  const { handle, store } = parts;
  handle.get_all_records<Record_with_moved_turns<Record_type>>({
    store_name: store.store_name,
    validate: read_with_moved_turns(store),
    receive_records: (readings) => {
      for (const reading of readings) {
        if (!reading.moved) continue;
        handle.put_record<unknown>({
          store_name: store.copy_store_name,
          record: reading.stored_record,
          validate: store.validate,
        });
        handle.put_record({ store_name: store.store_name, record: reading.record, validate: store.validate });
      }
      parts.continue_with();
    },
  });
}

// The move and the backfill run inside the reading of the record, in one pass over each turn, so a turn they cannot read, a pair the move cannot move, or a created_at the backfill cannot read fails as a record that cannot be read fails: on the stores, a storage failure naming the field, and the storage failure notice; in the restore, the refusal of the archive. The validators build the record and every turn afresh and pass the messages through untouched, so the move and the backfill change the record they read and leave the stored record exactly as it was.
function read_with_moved_turns<Record_type extends Record_with_turns>(
  store: Store_with_turns<Record_type>,
): Record_validator<Record_with_moved_turns<Record_type>> {
  return (value, field_path_prefix = "") => {
    const record = validate_naming_the_record(store, value, field_path_prefix);
    const turns_path = join_field_path(field_path_prefix, "turns");
    let moved = false;
    for (const [index, turn] of record.turns.entries()) {
      const turn_path = `${turns_path}[${index}]`;
      let moved_messages: Message_param[] | null;
      let backfilled_messages: Message_param[] | null;
      try {
        moved_messages = move_native_fetch_pairs(turn.messages, `${turn_path}.messages`);
        // The move has read every message of the turn, so the backfill meets only messages it can read.
        backfilled_messages = add_missing_message_timestamp_block(
          moved_messages ?? turn.messages,
          turn.created_at,
          turn_path,
        );
      } catch (error) {
        if (error instanceof Record_validation_error) {
          throw failure_describing_the_record(error, store.describe_record(record));
        }
        throw error;
      }
      const changed_messages = backfilled_messages ?? moved_messages;
      if (changed_messages === null) continue;
      turn.messages = changed_messages;
      moved = true;
    }
    return { record, moved, stored_record: value };
  };
}

// A field the validator cannot read names the record as a failure of the move or the backfill does: the conversation by the id it is stored with, or the meeting. A stored conversation without an id the validator reads cannot be named, and its failure goes on as the validator raised it.
function validate_naming_the_record<Record_type extends Record_with_turns>(
  store: Store_with_turns<Record_type>,
  value: unknown,
  field_path_prefix: string,
): Record_type {
  try {
    return store.validate(value, field_path_prefix);
  } catch (error) {
    if (error instanceof Record_validation_error) {
      const record_description = store.describe_stored_record(value);
      if (record_description !== null) throw failure_describing_the_record(error, record_description);
    }
    throw error;
  }
}

// The message is what the storage failure notice and the refusal of a restore show, so a failure of the validator, the move or the backfill says there which record it halted on, the conversation by its id or the meeting; the field path holds the index of the turn. The diagnostics log holds the field path and the reason, without the id.
function failure_describing_the_record(
  error: Record_validation_error,
  record_description: string,
): Record_validation_error {
  return new Record_validation_error({
    field_path: error.field_path,
    detail: `of ${record_description} ${error.detail}`,
    field_path_without_stored_value: error.field_path_without_stored_value,
    reason_without_stored_value: error.reason_without_stored_value,
  });
}

/**
 * The messages of one stored turn with every native fetch pair moved, or null when the turn holds no native fetch block, so a turn without one is left exactly as it is.
 * Every message is read, and every pair checked, before anything moves: a message the move cannot read, a fetch call with no result anywhere in the turn, and a fetch result without its call before it in the turn each halt.
 */
function move_native_fetch_pairs(messages: readonly unknown[], field_path: string): Message_param[] | null {
  const read_messages = messages.map((message, index) => read_message(message, `${field_path}[${index}]`));
  const fetch_blocks = read_messages.flatMap((read) =>
    (read.assistant_blocks ?? []).filter((block): block is Fetch_block => block.kind !== "other"),
  );
  if (fetch_blocks.length === 0) return null;
  const results_of_calls = check_fetch_pairs(fetch_blocks);
  return move_exchanges(read_messages, results_of_calls);
}

// Matches every fetch result to the open call of its id before it in the turn, and gives each call's result by the id of the call. The detail can quote the id, which the notice shows; the reason, which the diagnostics log holds, names no stored value.
function check_fetch_pairs(fetch_blocks: readonly Fetch_block[]): Map<string, Tool_result_block_param> {
  const open_calls = new Map<string, string>();
  const results_of_calls = new Map<string, Tool_result_block_param>();
  for (const block of fetch_blocks) {
    if (block.kind === "native_fetch_call") {
      open_calls.set(block.tool_use.id, block.field_path);
      continue;
    }
    const tool_use_id = block.tool_result.tool_use_id;
    if (!open_calls.has(tool_use_id)) {
      throw unmovable_pair(
        block.field_path,
        `is a web_fetch_tool_result (tool_use_id "${tool_use_id}") without its web_fetch call before it in the turn`,
        "is a web_fetch_tool_result without its web_fetch call before it in the turn",
      );
    }
    open_calls.delete(tool_use_id);
    results_of_calls.set(tool_use_id, block.tool_result);
  }
  const unanswered_call = open_calls.entries().next();
  if (!unanswered_call.done) {
    const [call_id, call_field_path] = unanswered_call.value;
    throw unmovable_pair(
      call_field_path,
      `is a web_fetch call (id "${call_id}") without its web_fetch_tool_result anywhere in the turn`,
      "is a web_fetch call without its web_fetch_tool_result anywhere in the turn",
    );
  }
  return results_of_calls;
}

/**
 * The messages of a turn with its native fetch pairs moved into exchanges, as the tool loop stores a call of the custom web_fetch and its result (drive_tool_loop): the API takes a tool_result block only in the user message that follows the message of its tool_use block.
 * An exchange starts at a fetch call. It closes after the first block at which each of its calls has its result and no other server tool call is open, so a pair of web_search or of code_execution, the one a fetch was called from among them, is never split by the user message. At the end of the run of assistant messages it stands in, a pause_turn continuation among them, it closes regardless, and a call open there takes its result from where it stands later in the turn.
 * A closed exchange becomes an assistant message with the blocks gathered since the last exchange and then the tool_use blocks in the order of the calls, and a user message with the tool_result blocks in the order of the results. The blocks after it continue in a new assistant message.
 * A stored assistant message that holds no native fetch block and stands outside an exchange, and every user message, are carried exactly as they stand.
 */
function move_exchanges(
  read_messages: readonly Read_message[],
  results_of_calls: ReadonlyMap<string, Tool_result_block_param>,
): Message_param[] {
  const moved_messages: Message_param[] = [];
  let gathered_blocks: Content_block[] = [];
  let calls: Tool_use_block_param[] = [];
  let results: Tool_result_block_param[] = [];
  const open_call_ids = new Set<string>();
  // Kept across the whole turn: a server tool call can be answered beyond a user message, as a code_execution call that ran a custom tool is answered.
  const open_server_call_ids = new Set<string>();
  const call_ids_answered_ahead = new Set<string>();

  const close_exchange = (): void => {
    moved_messages.push(
      { role: "assistant", content: [...gathered_blocks, ...calls] },
      { role: "user", content: results },
    );
    gathered_blocks = [];
    calls = [];
    results = [];
  };

  for (const [index, read] of read_messages.entries()) {
    const blocks = read.assistant_blocks;
    if (blocks === null) {
      moved_messages.push(read.message);
      continue;
    }
    const carried = calls.length === 0 && blocks.every((block) => block.kind === "other");
    for (const block of blocks) {
      if (block.kind === "other") {
        if (block.opened_server_call_id !== null) open_server_call_ids.add(block.opened_server_call_id);
        if (block.answered_server_call_id !== null) open_server_call_ids.delete(block.answered_server_call_id);
        if (!carried) gathered_blocks.push(block.block);
      } else if (block.kind === "native_fetch_call") {
        calls.push(block.tool_use);
        open_call_ids.add(block.tool_use.id);
      } else if (!call_ids_answered_ahead.has(block.tool_result.tool_use_id)) {
        results.push(block.tool_result);
        open_call_ids.delete(block.tool_result.tool_use_id);
      }
      if (calls.length > 0 && open_call_ids.size === 0 && open_server_call_ids.size === 0) close_exchange();
    }
    if (carried) {
      moved_messages.push(read.message);
      continue;
    }
    const next_message = read_messages.at(index + 1);
    const run_continues = next_message !== undefined && next_message.assistant_blocks !== null;
    if (calls.length > 0 && !run_continues) {
      for (const call_id of open_call_ids) {
        const result = results_of_calls.get(call_id);
        // check_fetch_pairs found the result of every call after it, so a call open at the end of its run has its result later in the turn.
        if (result === undefined) throw new Error(`The web_fetch call "${call_id}" has no result in its turn.`);
        results.push(result);
        call_ids_answered_ahead.add(call_id);
      }
      open_call_ids.clear();
      close_exchange();
    }
    if (calls.length === 0 && gathered_blocks.length > 0) {
      moved_messages.push({ role: "assistant", content: gathered_blocks });
      gathered_blocks = [];
    }
  }
  return moved_messages;
}

// One stored message read as far as the move needs it: an object, its role, and its content, a string or an array of blocks. Only the blocks of an assistant message are read further.
function read_message(value: unknown, field_path: string): Read_message {
  const message = expect_object(value, field_path);
  const role = expect_one_of(message.role, message_roles, join_field_path(field_path, "role"));
  if (typeof message.content === "string") return { message: value as Message_param, assistant_blocks: null };
  const content_path = join_field_path(field_path, "content");
  const content = expect_array(message.content, content_path);
  if (role !== "assistant") return { message: value as Message_param, assistant_blocks: null };
  return {
    message: value as Message_param,
    assistant_blocks: content.map((block, index) => read_assistant_block(block, `${content_path}[${index}]`)),
  };
}

// The tool_use block keeps the call's id and input; the tool name is the custom web_fetch's, and a caller the call carried, direct or code_execution, is not kept. The tool_result block holds the text and the error flag the native tool seam gives for the result, so a PDF source becomes its one sentence and nothing of the PDF is kept.
function read_assistant_block(value: unknown, field_path: string): Read_block {
  const block = expect_object(value, field_path);
  const block_type = expect_string(block.type, join_field_path(field_path, "type"));
  if (block_type === "server_tool_use" && block.name === web_fetch_native_tool.name) {
    return {
      kind: "native_fetch_call",
      field_path,
      tool_use: {
        type: "tool_use",
        id: expect_non_empty_string(block.id, join_field_path(field_path, "id")),
        name: web_fetch_tool_name,
        input: expect_object(block.input, join_field_path(field_path, "input")),
      },
    };
  }
  if (block_type === "web_fetch_tool_result") {
    const fetch_result = read_web_fetch_tool_result(block, field_path);
    const seam_result = interpret_web_fetch_tool_result(fetch_result);
    return {
      kind: "native_fetch_result",
      field_path,
      tool_result: {
        type: "tool_result",
        tool_use_id: fetch_result.tool_use_id,
        content: seam_result.text,
        is_error: seam_result.is_error,
      },
    };
  }
  return {
    kind: "other",
    block: block as unknown as Content_block,
    opened_server_call_id: block_type === "server_tool_use" && typeof block.id === "string" ? block.id : null,
    answered_server_call_id:
      block_type.endsWith("_tool_result") && typeof block.tool_use_id === "string" ? block.tool_use_id : null,
  };
}

// A web_fetch_tool_result block read as far as the native tool seam reads it, so the seam meets no field it cannot read: the error code of a fetch error; the URL, the title and the source type of a fetched page, and the source's text when the source is text.
function read_web_fetch_tool_result(block: Record<string, unknown>, field_path: string): Web_fetch_tool_result_block {
  expect_non_empty_string(block.tool_use_id, join_field_path(field_path, "tool_use_id"));
  const content_path = join_field_path(field_path, "content");
  const content = expect_object(block.content, content_path);
  const content_type = expect_one_of(content.type, web_fetch_tool_result_content_types, join_field_path(content_path, "type"));
  if (content_type === "web_fetch_tool_result_error") {
    expect_string(content.error_code, join_field_path(content_path, "error_code"));
    return block as unknown as Web_fetch_tool_result_block;
  }
  expect_string(content.url, join_field_path(content_path, "url"));
  const page_path = join_field_path(content_path, "content");
  const page = expect_object(content.content, page_path);
  expect_optional_nullable_string(page.title, join_field_path(page_path, "title"));
  const source_path = join_field_path(page_path, "source");
  const source = expect_object(page.source, source_path);
  if (expect_string(source.type, join_field_path(source_path, "type")) === "text") {
    expect_string(source.data, join_field_path(source_path, "data"));
  }
  return block as unknown as Web_fetch_tool_result_block;
}

// The detail can name the id of the call, which the notice shows; the reason, which the diagnostics log holds, names no stored value.
function unmovable_pair(field_path: string, detail: string, reason_without_stored_value: string = detail): Record_validation_error {
  return new Record_validation_error({ field_path, detail, reason_without_stored_value });
}

/**
 * The backfill of one stored turn: its messages with the message timestamp block added to its user message, or null when that message carries the block or the turn has none, so such a turn is left exactly as it is.
 * The user message is the first message from the user in the turn, whatever its content (find_user_message_of_turn), and its content gains the block in the shape compose_new_user_message builds (content_with_message_timestamp_block). The block is rendered from the turn's created_at in the time zone of the browser the backfill runs in, with the offset that zone has at that instant. The message and its content are built afresh, so the stored message stays exactly as it was.
 * A created_at that is not a readable time halts, on every turn, a turn whose message carries the block among them. The detail can quote the created_at, which the notice shows; the reason, which the diagnostics log holds, names no stored value.
 */
function add_missing_message_timestamp_block(
  messages: readonly Message_param[],
  created_at: string,
  turn_path: string,
): Message_param[] | null {
  const sent_at = new Date(created_at);
  if (Number.isNaN(sent_at.getTime())) {
    throw new Record_validation_error({
      field_path: join_field_path(turn_path, "created_at"),
      detail: `is not a readable time (received ${JSON.stringify(created_at)})`,
      reason_without_stored_value: "is not a readable time",
    });
  }
  const user_message = find_user_message_of_turn(messages);
  if (user_message === null) return null;
  const content_with_timestamp = content_with_message_timestamp_block(user_message.content, sent_at);
  if (content_with_timestamp === null) return null;
  return messages.map((message, message_index) =>
    message_index === user_message.index ? { ...message, content: content_with_timestamp } : message,
  );
}

/**
 * The content of a user message with the message timestamp block where compose_new_user_message puts it, behind the context window block and ahead of the person's content, or null when the content carries the block, so a second run changes nothing.
 * A string becomes the block and then one text block holding the string. An array of blocks carries the block when one of its first two blocks is a text block whose text opens with the message timestamp tag; otherwise it takes the block right after a context window block that opens it, and first otherwise, ahead of a document block and of the rather-not-say turn's label and note, and every block it holds is carried exactly as it stands.
 */
function content_with_message_timestamp_block(
  content: Message_param["content"],
  sent_at: Date,
): Content_block[] | null {
  if (typeof content === "string") return [render_message_timestamp_block(sent_at), { type: "text", text: content }];
  const opening_texts = content.slice(0, 2).map(text_of_text_block);
  if (opening_texts.some((text) => text !== null && text.startsWith(message_timestamp_opening_tag))) return null;
  const timestamp_position = opening_texts[0]?.startsWith(context_window_opening_tag) ? 1 : 0;
  return [
    ...content.slice(0, timestamp_position),
    render_message_timestamp_block(sent_at),
    ...content.slice(timestamp_position),
  ];
}

// The first message from the user; one holding a tool_result block is a tool's answer, never the person's.
function find_user_message_of_turn(
  messages: readonly Message_param[],
): { index: number; content: Message_param["content"] } | null {
  const index = messages.findIndex((message) => message.role === "user");
  if (index === -1) return null;
  const { content } = messages[index];
  if (typeof content !== "string" && content.some(is_tool_result_block)) return null;
  return { index, content };
}

// Whether a block is a tool_result block. The move does not read the blocks of a user message, so the backfill reads each block without trusting its shape.
function is_tool_result_block(block: unknown): boolean {
  if (typeof block !== "object" || block === null) return false;
  return (block as { type?: unknown }).type === "tool_result";
}

// The text of a text block, or null for any other block. The move does not read the blocks of a user message, so the backfill reads each block without trusting its shape.
function text_of_text_block(block: unknown): string | null {
  if (typeof block !== "object" || block === null) return null;
  const { type, text } = block as { type?: unknown; text?: unknown };
  return type === "text" && typeof text === "string" ? text : null;
}
