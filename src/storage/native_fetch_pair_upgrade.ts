import { web_fetch_native_tool } from "../anthropic/anthropic_models";
import type {
  Message_param,
  Tool_result_block_param,
  Tool_use_block_param,
  Web_fetch_tool_result_block,
} from "../anthropic/anthropic_types";
import { interpret_web_fetch_tool_result, web_fetch_tool_name } from "../otis/web_fetch_tool";
import { validate_stored_conversation } from "./conversation_store";
import {
  conversations_store_name,
  meetings_store_name,
  register_upgrade_handler,
  type Upgrade_handler,
} from "./indexed_db";
import { validate_stored_meeting } from "./meeting_store";
import { run_upgrade_step, type Storage_transaction_handle, type Storage_transaction_step } from "./seam/database_seam";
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

// The upgrade handler of database version 2. Stored turns from before the custom web_fetch hold native fetch pairs, a server_tool_use block named web_fetch and its web_fetch_tool_result block, and the API rejects their replay beside the custom tool of that tool name (anthropic_experiments/old_transcript_beside_custom_web_fetch/). The handler moves every stored turn of every conversation and of the meeting once, and each native fetch pair becomes a custom fetch pair.
const native_fetch_pair_upgrade_version = 2;

type Message_role = Message_param["role"];
type Content_block = Exclude<Message_param["content"], string>[number];

const message_roles: readonly Message_role[] = ["user", "assistant"];
const web_fetch_tool_result_content_types = ["web_fetch_result", "web_fetch_tool_result_error"] as const;
const expect_optional_nullable_string = expectation_allowing_absence(expectation_allowing_null(expect_string));

// One block of an assistant message as the move reads it: a call of the native web_fetch, read into the tool_use block it becomes; a result of the native web_fetch, read into the tool_result block it becomes; or any other block, carried exactly as it stands.
type Read_block =
  | { kind: "native_fetch_call"; field_path: string; tool_use: Tool_use_block_param }
  | { kind: "native_fetch_result"; field_path: string; tool_result: Tool_result_block_param }
  | { kind: "other"; field_path: string; block: Content_block };

interface Record_with_moved_turns<Record_type> {
  record: Record_type;
  moved: boolean;
}

type Record_with_turns = { turns: Array<{ messages: Message_param[] }> };

// Called once before the first open of the personal data database (src/main.ts).
export function install_native_fetch_pair_upgrade_handler(): void {
  register_upgrade_handler({ version: native_fetch_pair_upgrade_version, handler: native_fetch_pair_upgrade_handler });
}

const native_fetch_pair_upgrade_handler: Upgrade_handler = (parts) =>
  run_upgrade_step({ ...parts, step: move_native_fetch_pairs_step });

// The conversations first, then the meeting, each store read whole before anything of it is put back.
const move_native_fetch_pairs_step: Storage_transaction_step = (handle, continue_with) => {
  move_turns_of_store({
    handle,
    store_name: conversations_store_name,
    validate: validate_stored_conversation,
    continue_with: () =>
      move_turns_of_store({ handle, store_name: meetings_store_name, validate: validate_stored_meeting, continue_with }),
  });
};

// Reads every record of one store through its validator with every turn moved, and puts back, through the same validator, each record one of whose turns moved. A record without a native fetch pair is not written.
function move_turns_of_store<Record_type extends Record_with_turns>(parts: {
  handle: Storage_transaction_handle;
  store_name: string;
  validate: Record_validator<Record_type>;
  continue_with: () => void;
}): void {
  parts.handle.get_all_records<Record_with_moved_turns<Record_type>>({
    store_name: parts.store_name,
    validate: read_with_moved_turns(parts.validate),
    receive_records: (readings) => {
      for (const reading of readings) {
        if (!reading.moved) continue;
        parts.handle.put_record({ store_name: parts.store_name, record: reading.record, validate: parts.validate });
      }
      parts.continue_with();
    },
  });
}

// The move runs inside the reading of the record, so a turn it cannot read, or a pair it cannot move, fails as a record that cannot be read fails: a storage failure naming the field, and the storage failure notice.
function read_with_moved_turns<Record_type extends Record_with_turns>(
  validate: Record_validator<Record_type>,
): Record_validator<Record_with_moved_turns<Record_type>> {
  return (value, field_path_prefix = "") => {
    const record = validate(value, field_path_prefix);
    const turns_path = join_field_path(field_path_prefix, "turns");
    let moved = false;
    for (const [index, turn] of record.turns.entries()) {
      const moved_messages = move_native_fetch_pairs(turn.messages, `${turns_path}[${index}].messages`);
      if (moved_messages === null) continue;
      turn.messages = moved_messages;
      moved = true;
    }
    return { record, moved };
  };
}

// The messages of one stored turn with every native fetch pair moved, or null when the turn holds none, so a turn without one is left exactly as it is.
function move_native_fetch_pairs(messages: readonly unknown[], field_path: string): Message_param[] | null {
  const moved_messages: Message_param[] = [];
  let moved = false;
  for (const [index, message] of messages.entries()) {
    const replacement = move_pairs_of_message(message, `${field_path}[${index}]`);
    if (replacement === null) {
      moved_messages.push(message as Message_param);
      continue;
    }
    moved_messages.push(...replacement);
    moved = true;
  }
  return moved ? moved_messages : null;
}

// The messages one stored message becomes, or null when it holds no native fetch block, so it is left exactly as it is. A message is read as far as the move needs it: an object, its role, and its content, a string or an array of blocks. Only the blocks of an assistant message are walked.
function move_pairs_of_message(value: unknown, field_path: string): Message_param[] | null {
  const message = expect_object(value, field_path);
  const role = expect_one_of(message.role, message_roles, join_field_path(field_path, "role"));
  if (typeof message.content === "string") return null;
  const content_path = join_field_path(field_path, "content");
  const content = expect_array(message.content, content_path);
  if (role !== "assistant") return null;
  const blocks = content.map((block, index) => read_assistant_block(block, `${content_path}[${index}]`));
  if (blocks.every((block) => block.kind === "other")) return null;
  return move_pairs_of_assistant_blocks(blocks);
}

/**
 * The messages one assistant message becomes when its native fetch pairs are moved. The message ends after the tool_use blocks of its calls; the next message, from the user, holds their tool_result blocks in the order the results stood; the blocks after the results continue in a new assistant message. This is how the tool loop stores a call of the custom web_fetch and its result (drive_tool_loop), and the API takes a tool_result block only in the user message that follows the message of its tool_use block.
 * A pair that cannot be moved so throws: a call without its result in the same message, a result without its call before it, a block between a call and its result, or a call among the results of earlier calls.
 */
function move_pairs_of_assistant_blocks(blocks: readonly Read_block[]): Message_param[] {
  for (const block of blocks) {
    if (block.kind !== "native_fetch_call") continue;
    const call_id = block.tool_use.id;
    const answered = blocks.some(
      (candidate) => candidate.kind === "native_fetch_result" && candidate.tool_result.tool_use_id === call_id,
    );
    if (!answered) {
      throw unmovable_pair(
        block.field_path,
        `is a web_fetch call (id "${call_id}") without its web_fetch_tool_result in the same message`,
        "is a web_fetch call without its web_fetch_tool_result in the same message",
      );
    }
  }

  const moved_messages: Message_param[] = [];
  let assistant_blocks: Content_block[] = [];
  let result_blocks: Tool_result_block_param[] = [];
  let open_call_ids: string[] = [];
  const close_exchange = (): void => {
    moved_messages.push({ role: "assistant", content: assistant_blocks }, { role: "user", content: result_blocks });
    assistant_blocks = [];
    result_blocks = [];
  };

  for (const block of blocks) {
    if (block.kind === "native_fetch_call") {
      if (result_blocks.length > 0) {
        if (open_call_ids.length > 0) {
          throw unmovable_pair(block.field_path, "is a web_fetch call among the web_fetch_tool_result blocks of earlier calls");
        }
        close_exchange();
      }
      assistant_blocks.push(block.tool_use);
      open_call_ids.push(block.tool_use.id);
    } else if (block.kind === "native_fetch_result") {
      const tool_use_id = block.tool_result.tool_use_id;
      if (!open_call_ids.includes(tool_use_id)) {
        throw unmovable_pair(
          block.field_path,
          `is a web_fetch_tool_result (tool_use_id "${tool_use_id}") without its web_fetch call before it in the same message`,
          "is a web_fetch_tool_result without its web_fetch call before it in the same message",
        );
      }
      open_call_ids = open_call_ids.filter((call_id) => call_id !== tool_use_id);
      result_blocks.push(block.tool_result);
    } else {
      if (open_call_ids.length > 0) {
        throw unmovable_pair(block.field_path, "stands between a web_fetch call and its web_fetch_tool_result");
      }
      if (result_blocks.length > 0) close_exchange();
      assistant_blocks.push(block.block);
    }
  }
  if (result_blocks.length > 0) close_exchange();
  else if (assistant_blocks.length > 0) moved_messages.push({ role: "assistant", content: assistant_blocks });
  return moved_messages;
}

// The tool_use block keeps the call's id and input; the tool name is the custom web_fetch's. The tool_result block holds the text and the error flag the native tool seam gives for the result, so a PDF source becomes its one sentence and nothing of the PDF is kept.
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
  return { kind: "other", field_path, block: block as unknown as Content_block };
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
