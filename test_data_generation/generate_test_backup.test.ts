import "fake-indexeddb/auto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { otis_model } from "@src/anthropic/anthropic_models";
import type { Message, Message_param } from "@src/anthropic/anthropic_types";
import { record_model_usage } from "@src/anthropic/record_model_usage";
import { build_backup_archive, parse_backup_archive } from "@src/backup/backup_archive";
import {
  read_all_object_stores_with_database_version,
  read_backed_up_local_storage,
} from "@src/backup/persisted_state_transfer";
import { restore_from_backup_file } from "@src/backup/restore_backup";
import { render_conversation_opening } from "@src/otis/conversation_opening";
import { compose_new_user_message } from "@src/otis/conversation_turn";
import { create_category, type Stored_conversation_category } from "@src/storage/conversation_category_store";
import {
  create_conversation,
  mark_turn_revealed,
  taxonomize_conversation,
  type Stored_turn,
} from "@src/storage/conversation_store";
import { commit_conversation_turn } from "@src/storage/conversation_turn_commit";
import { write_notebook_page } from "@src/storage/notebook_store";
import { read_cache_enabled, read_cache_TTL, type Cache_TTL } from "@src/storage/technical_config_storage";
import {
  dummy_conversations,
  dummy_notebook_page,
  dummy_shelf_name,
  type Dummy_conversation,
  type Dummy_turn,
} from "./dummy_content";

const real_backup_path = join(import.meta.dirname, "_real_conversation_backups", "OTIS_backup_2026-10-30_14-19.zip");
const generated_backup_path = join(import.meta.dirname, "generated_backups", "OTIS_test_backup.zip");

// Sizes and timing as the real backup shows them: a conversation's first request carries the system prompt, the tools and the opening, and the reply lands some seconds after the send.
const first_request_base_tokens = 14_200;
const uncached_input_tokens = 4;
const reply_delay_seconds = 20;
const conversation_start_lead_minutes = 1;
const shelving_delay_minutes = 5;
const cache_lifetime_minutes: Record<Cache_TTL, number> = { "5m": 5, "1h": 60 };

// The API never issued this signature, which is why every dummy carries the [DUMMY] mark: a dummy conversation is not meant to be continued online.
const dummy_thinking_signature = "DUMMY_SIGNATURE";

interface Previous_send {
  sent_at: Date;
  request_tokens: number;
  reply_tokens: number;
}

/**
 * The real backup is restored first, the dummies are seeded on top through the app's own writers, and the archive is built by the app's own Backup code.
 * The finished archive goes through the restore once more, so a file that the app would refuse never lands in the output.
 */
test("generates the test backup", async () => {
  const real_backup_bytes = new Uint8Array(await readFile(real_backup_path));
  const real_backup_created_at = parse_backup_archive(real_backup_bytes).created_at;
  await restore_archive(real_backup_bytes);

  const shelf = await create_dummy_shelf(real_backup_created_at);
  for (const conversation of dummy_conversations) {
    await seed_dummy_conversation(conversation, shelf, real_backup_created_at);
  }
  await write_notebook_page(dummy_notebook_page.title, dummy_notebook_page.markdown);
  vi.useRealTimers();

  const local_storage = read_backed_up_local_storage();
  const { object_stores, database_version } = await read_all_object_stores_with_database_version();
  const archive_bytes = await build_backup_archive({ local_storage, object_stores }, new Date(), database_version);
  await restore_archive(archive_bytes);
  await mkdir(dirname(generated_backup_path), { recursive: true });
  await writeFile(generated_backup_path, archive_bytes);
  console.log(`${generated_backup_path}: ${archive_bytes.length} bytes`);
}, 60_000);

async function restore_archive(archive_bytes: Uint8Array): Promise<void> {
  await restore_from_backup_file(new File([new Uint8Array(archive_bytes)], "backup.zip"), {
    confirm_overwrite: () => true,
  });
}

async function create_dummy_shelf(real_backup_created_at: Date): Promise<Stored_conversation_category> {
  const shelving_minutes = dummy_conversations
    .filter((conversation) => conversation.shelved !== undefined)
    .map((conversation) => last_turn_of(conversation).minutes_before_backup - shelving_delay_minutes);
  // The shelf comes into being with the first conversation put on it.
  set_clock(real_backup_created_at, Math.max(...shelving_minutes));
  return create_category(dummy_shelf_name);
}

async function seed_dummy_conversation(
  conversation: Dummy_conversation,
  shelf: Stored_conversation_category,
  real_backup_created_at: Date,
): Promise<void> {
  const conversation_id = crypto.randomUUID();
  set_clock(real_backup_created_at, first_turn_of(conversation).minutes_before_backup + conversation_start_lead_minutes);
  await create_conversation({
    conversation_id,
    intent_id: conversation.intent_id,
    conversation_opening: render_conversation_opening(),
    settings: { model: otis_model },
  });

  let previous_send: Previous_send | null = null;
  for (const dummy_turn of conversation.turns) {
    previous_send = await seed_dummy_turn({ conversation_id, conversation, dummy_turn, previous_send, real_backup_created_at });
  }

  if (conversation.shelved !== undefined) {
    set_clock(real_backup_created_at, last_turn_of(conversation).minutes_before_backup - shelving_delay_minutes);
    await taxonomize_conversation(conversation_id, { ...conversation.shelved, category_id: shelf.category_id });
  }
}

async function seed_dummy_turn(parts: {
  conversation_id: string;
  conversation: Dummy_conversation;
  dummy_turn: Dummy_turn;
  previous_send: Previous_send | null;
  real_backup_created_at: Date;
}): Promise<Previous_send> {
  const { conversation_id, dummy_turn, previous_send } = parts;
  set_clock(parts.real_backup_created_at, dummy_turn.minutes_before_backup);
  const sent_at = new Date();
  const cache_TTL = read_cache_enabled() ? read_cache_TTL() : undefined;
  const transcript_tokens =
    previous_send === null ? first_request_base_tokens : previous_send.request_tokens + previous_send.reply_tokens;
  const request_tokens = transcript_tokens + estimate_tokens(dummy_turn.prompt);
  const reply_tokens = estimate_tokens(dummy_turn.reply);
  // The previous request is read from the cache while its entry lives; a later send pays for the whole request again.
  const cache_read_tokens =
    previous_send !== null &&
    cache_TTL !== undefined &&
    sent_at.getTime() - previous_send.sent_at.getTime() <= cache_lifetime_minutes[cache_TTL] * 60_000
      ? previous_send.request_tokens
      : 0;

  const reply: Message_param = {
    role: "assistant",
    content: [
      { type: "thinking", thinking: "", signature: dummy_thinking_signature },
      { type: "text", text: dummy_turn.reply },
    ],
  };
  const turn: Stored_turn = {
    turn_id: crypto.randomUUID(),
    intent_id: parts.conversation.intent_id,
    user_prompt: dummy_turn.prompt,
    turn_status: "ready_to_reveal",
    created_at: sent_at.toISOString(),
    messages: [compose_new_user_message(dummy_turn.prompt, sent_at), reply],
    message_id: `msg_DUMMY_${crypto.randomUUID().replaceAll("-", "")}`,
    request_tokens,
    first_round_request_tokens: request_tokens,
    round_count: 1,
    ...(cache_TTL === undefined ? {} : { cache_TTL }),
  };

  set_clock(parts.real_backup_created_at, dummy_turn.minutes_before_backup, reply_delay_seconds);
  await record_model_usage(
    dummy_response(turn.message_id, reply, dummy_usage({ request_tokens, cache_read_tokens, reply_tokens, cache_TTL })),
    { purpose: "conversation_turn", conversation_id, round: 0 },
  );
  await commit_conversation_turn({ conversation_id, turn, tool_results: [], staged_steps: [] });
  await mark_turn_revealed(conversation_id, turn.turn_id);
  return { sent_at, request_tokens, reply_tokens };
}

function dummy_usage(parts: {
  request_tokens: number;
  cache_read_tokens: number;
  reply_tokens: number;
  cache_TTL: Cache_TTL | undefined;
}): object {
  const { request_tokens, cache_read_tokens, reply_tokens, cache_TTL } = parts;
  const cache_creation_tokens = cache_TTL === undefined ? 0 : request_tokens - cache_read_tokens - uncached_input_tokens;
  const thinking_tokens = reply_tokens;
  return {
    input_tokens: request_tokens - cache_read_tokens - cache_creation_tokens,
    cache_creation_input_tokens: cache_creation_tokens,
    cache_read_input_tokens: cache_read_tokens,
    cache_creation: {
      ephemeral_5m_input_tokens: cache_TTL === "5m" ? cache_creation_tokens : 0,
      ephemeral_1h_input_tokens: cache_TTL === "1h" ? cache_creation_tokens : 0,
    },
    output_tokens: reply_tokens + thinking_tokens,
    output_tokens_details: { thinking_tokens },
    service_tier: "standard",
    inference_geo: "global",
    speed: "standard",
  };
}

function dummy_response(message_id: string, reply: Message_param, usage: object): Message {
  return {
    id: message_id,
    type: "message",
    role: "assistant",
    model: otis_model,
    content: reply.content,
    stop_reason: "end_turn",
    stop_sequence: null,
    usage,
  } as unknown as Message;
}

function set_clock(real_backup_created_at: Date, minutes_before_backup: number, seconds_after = 0): void {
  vi.setSystemTime(real_backup_created_at.getTime() - minutes_before_backup * 60_000 + seconds_after * 1_000);
}

function estimate_tokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function first_turn_of(conversation: Dummy_conversation): Dummy_turn {
  const first_turn = conversation.turns.at(0);
  if (first_turn === undefined) throw new Error("A dummy conversation needs at least one turn.");
  return first_turn;
}

function last_turn_of(conversation: Dummy_conversation): Dummy_turn {
  const last_turn = conversation.turns.at(-1);
  if (last_turn === undefined) throw new Error("A dummy conversation needs at least one turn.");
  return last_turn;
}
