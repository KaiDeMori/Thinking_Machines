import { describe_reply_failure, type Otis_reply_outcome } from "../anthropic/anthropic_client_seam";
import {
  code_execution_native_tools,
  otis_model,
  otis_reasoning_effort,
  otis_thinking_type,
} from "../anthropic/anthropic_models";
import type { Message_param } from "../anthropic/anthropic_types";
import { create_logger, preview_for_log } from "../diagnostics/otis_log";
import { log_turn_outcome, log_turn_start, set_log_key } from "../diagnostics/file_log";
import { apply_artificial_thinking_delay } from "../dev/artificial_thinking_delay";
import type { Otis_prose_layers } from "./otis_prompt_assembler";
import { clouds_realm_tool_bundle, realm_tool_bundle } from "./realm_tools";
import { run_otis_turn } from "./run_otis_turn";
import { otis_character_layer, otis_notebook_stance_layer, type Available_intent } from "./otis_prose_layers";
import { ruse_generator_tool_bundle } from "./ruse_generator_tool";
import { escape_shown_in_chat_markers } from "./shown_in_chat";
import { build_failure_block_to_otis } from "./system_notices";
import { otis_tool_bundles } from "./tool_composition";
import {
  render_entry_to_otis,
  tool_entry_registry,
  type Tool_entry_registry,
} from "./tool_entry_registry";
import { read_current_user } from "../storage/user_store";
import {
  read_active_topic,
  store_reply_awaiting_reveal,
  store_resolved_failure,
  type Stored_reply_status,
  type Stored_turn,
} from "../storage/topic_store";

const otis_reply_max_tokens = 4096;

const turn_log = create_logger("turn");

// A ready reply runs the deferred reveal; a resolved failure is already a completed turn to re-render; a can't-start (no user) is the only genuine pre-flight failure the caller surfaces.
export type Turn_execution_result =
  | { kind: "reply_ready" }
  | { kind: "resolved_failure" }
  | { kind: "could_not_start"; detail: string };

export async function execute_pending_turn(
  api_key: string,
  pending_turn: Stored_turn,
  selected_intent: Available_intent,
  topic_id: string,
): Promise<Turn_execution_result> {
  const active_topic = await read_active_topic();
  const prior_complete_turns = (active_topic?.turns ?? []).filter(
    (turn) => turn.turn_status !== "awaiting_reply" && turn.turn_id !== pending_turn.turn_id,
  );

  const current_user = read_current_user();
  if (!current_user) {
    return { kind: "could_not_start", detail: "No current user for this turn." };
  }

  const realm_bundle_for_turn =
    selected_intent.intent_id === "clouds_in_the_sky" ? clouds_realm_tool_bundle : realm_tool_bundle;

  set_log_key(topic_id);
  turn_log.log(
    `turn start — intent=${selected_intent.intent_id} model=${otis_model} effort=${otis_reasoning_effort} thinking=${otis_thinking_type}`,
  );
  log_turn_start({
    label: `topic ${topic_id}`,
    intent_id: selected_intent.intent_id,
    model: otis_model,
    reasoning_effort: otis_reasoning_effort,
    thinking_type: otis_thinking_type,
    user_prompt: pending_turn.user_prompt,
  });

  const outcome = await run_otis_turn({
    api_key,
    prose_layers: build_prose_layers(selected_intent),
    conversation: build_conversation(prior_complete_turns, pending_turn.user_prompt),
    tool_bundles: [
      ...otis_tool_bundles(current_user.user_id),
      ruse_generator_tool_bundle(api_key),
      realm_bundle_for_turn,
      { tools: code_execution_native_tools },
    ],
    model: otis_model,
    max_tokens: otis_reply_max_tokens,
    reasoning_effort: otis_reasoning_effort,
    thinking_type: otis_thinking_type,
  });
  if (outcome.status !== "reply_ready") {
    const failure_detail = describe_reply_failure(outcome);
    turn_log.error(`turn failed — ${failure_detail}`);
    log_turn_outcome(failure_detail);
    await apply_artificial_thinking_delay();
    await store_resolved_failure(
      topic_id,
      pending_turn.turn_id,
      outcome.status === "reply_truncated" ? outcome.reply_text : null,
      outcome.entries,
      to_stored_reply_status(outcome),
    );
    return { kind: "resolved_failure" };
  }
  turn_log.log(`turn ready — ${preview_for_log(outcome.reply_text, 120)}`);
  log_turn_outcome("reply_ready");

  await apply_artificial_thinking_delay();

  await store_reply_awaiting_reveal(
    topic_id,
    pending_turn.turn_id,
    outcome.reply_text,
    outcome.entries,
  );
  return { kind: "reply_ready" };
}

// Maps a resolved failure Otis_reply_outcome to its persisted form — dropping the entries (they persist separately in tool_entries) and the truncated partial reply (it rides otis_reply).
export function to_stored_reply_status(
  outcome: Exclude<Otis_reply_outcome, { status: "reply_ready" }>,
): Stored_reply_status {
  switch (outcome.status) {
    case "reply_truncated":
      return {
        status: "reply_truncated",
        ...(outcome.output_tokens === undefined ? {} : { output_tokens: outcome.output_tokens }),
      };
    case "reply_empty":
      return { status: "reply_empty", content_block_types: outcome.content_block_types };
    case "refused":
      return {
        status: "refused",
        ...(outcome.category ? { category: outcome.category } : {}),
        ...(outcome.explanation ? { explanation: outcome.explanation } : {}),
      };
    case "context_exhausted":
      return { status: "context_exhausted" };
    case "tool_rounds_exhausted":
      return { status: "tool_rounds_exhausted", round_limit: outcome.round_limit };
    case "request_unreachable":
    case "access_rejected":
    case "provider_transient":
    case "request_invalid":
      return {
        status: outcome.status,
        ...(outcome.http_status === undefined ? {} : { http_status: outcome.http_status }),
        ...(outcome.error_type ? { error_type: outcome.error_type } : {}),
        message: outcome.message,
        ...(outcome.request_id ? { request_id: outcome.request_id } : {}),
      };
  }
}

export function build_prose_layers(selected_intent: Available_intent): Otis_prose_layers {
  return {
    character: otis_character_layer,
    intent: selected_intent.intent_layer,
    notebook_stance: otis_notebook_stance_layer,
  };
}

export function build_conversation(
  prior_turns: Stored_turn[],
  new_user_prompt: string,
  registry: Tool_entry_registry = tool_entry_registry,
): Message_param[] {
  const conversation: Message_param[] = [];
  for (const turn of prior_turns) {
    if (!turn.otis_reply && !turn.resolved_status) continue;
    conversation.push({ role: "user", content: escape_shown_in_chat_markers(turn.user_prompt) });
    (turn.tool_entries ?? []).forEach((entry, index) => {
      const synthetic_id = `${turn.turn_id}_entry_${index}`;
      conversation.push({
        role: "assistant",
        content: [
          { type: "tool_use", id: synthetic_id, name: entry.tool_name, input: escape_call_input(entry.call_input) },
        ],
      });
      conversation.push({
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: synthetic_id,
            // The entry renderer owns its own escaping (it emits real markers via wrap_shown_in_chat), so its output is not re-escaped here — that would neutralize the very markers it produced.
            content: render_entry_to_otis(entry, registry),
            is_error: entry.result.outcome === "error",
          },
        ],
      });
    });
    if (turn.resolved_status) {
      // The failure block replaces otis_reply in the assistant slot — occupying the reply slot keeps the user/assistant alternation valid, and the framing line plus <shown_in_chat> mark it as machinery to Otis. A truncation's partial reply (Otis's real words) precedes the block.
      const partial_reply = turn.otis_reply ? `${escape_shown_in_chat_markers(turn.otis_reply)}\n\n` : "";
      conversation.push({
        role: "assistant",
        content: partial_reply + build_failure_block_to_otis(turn.resolved_status),
      });
    } else {
      conversation.push({ role: "assistant", content: escape_shown_in_chat_markers(turn.otis_reply ?? "") });
    }
  }
  conversation.push({ role: "user", content: escape_shown_in_chat_markers(new_user_prompt) });
  return conversation;
}

// A replayed tool call is context-only — never re-executed — so neutralizing a stray marker in its arguments is safe: escaping over the serialized form can only touch string values (the tag is never a JSON key or structural token), and the escaped form introduces no `"` or `\`, so the JSON stays valid and round-trips.
function escape_call_input(call_input: unknown): unknown {
  return JSON.parse(escape_shown_in_chat_markers(JSON.stringify(call_input)));
}
