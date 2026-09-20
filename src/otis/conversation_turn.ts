import { describe_reply_failure, type Otis_reply_outcome } from "../anthropic/anthropic_client_seam";
import {
  code_execution_native_tools,
  otis_model_max_tokens,
  otis_thinking_type,
} from "../anthropic/anthropic_models";
import type { Message_param } from "../anthropic/anthropic_types";
import { conversation_history_read_tool_bundle } from "../conversation_history/conversation_history_read_tools";
import { conversation_history_write_tool_bundle } from "../conversation_history/conversation_history_write_tools";
import { create_logger, preview_for_log } from "../diagnostics/otis_log";
import { log_turn_outcome, log_turn_start, set_log_key } from "../diagnostics/file_log";
import { apply_artificial_thinking_delay } from "../dev/artificial_thinking_delay";
import { resolve_thinking_visuals_debug_outcome, thinking_visuals_debug_mode_active } from "../dev/thinking_visuals_debug_mode";
import type { Otis_prose_layers } from "./otis_prompt_assembler";
import { otis_manual_tool_bundle } from "./otis_manual_tool";
import { build_user_context_for_current_user } from "./otis_user_context";
import { clouds_realm_tool_bundle, realm_tool_bundle } from "./realm_tools";
import { run_otis_turn } from "./run_otis_turn";
import { otis_character_layer, otis_notebook_stance_layer, type Available_intent } from "./otis_prose_layers";
import { ruse_generator_tool_bundle } from "./ruse_generator_tool";
import { escape_shown_in_chat_markers } from "./shown_in_chat";
import { otis_tool_bundles } from "./tool_composition";
import {
  read_selected_otis_model,
  read_selected_reasoning_effort,
} from "../storage/technical_config_storage";
import { read_current_user } from "../storage/user_store";
import { recall_message_to_append, render_recall_message } from "./recall_message";
import {
  read_active_conversation,
  record_send_attempt,
  store_reply_awaiting_reveal,
  store_resolved_failure,
  type Stored_reply_status,
  type Stored_turn,
} from "../storage/conversation_store";
import { write_tool_results_for_turn } from "../storage/tool_result_store";
import { begin_unload_guard, end_unload_guard } from "../ui/unload_guard";

const max_send_attempts = 3;

const turn_log = create_logger("turn");

// Only could_not_start is a genuine pre-flight failure; the other two are already-resolved turns to render.
export type Turn_execution_result =
  | { kind: "reply_ready" }
  | { kind: "resolved_failure" }
  | { kind: "could_not_start"; detail: string };

/**
 * The guarded span covers the model request, the tool loop, the artificial thinking delay,
 * and the persistence writes: leaving the page anywhere inside it discards an already-paid
 * reply that is not yet stored, and the turn re-sends on the next load.
 */
export async function execute_pending_turn(
  api_key: string,
  pending_turn: Stored_turn,
  selected_intent: Available_intent,
  conversation_id: string,
): Promise<Turn_execution_result> {
  begin_unload_guard();
  try {
    return await execute_pending_turn_unguarded(api_key, pending_turn, selected_intent, conversation_id);
  } finally {
    end_unload_guard();
  }
}

async function execute_pending_turn_unguarded(
  api_key: string,
  pending_turn: Stored_turn,
  selected_intent: Available_intent,
  conversation_id: string,
): Promise<Turn_execution_result> {
  set_log_key(conversation_id);
  const attempt_number = await record_send_attempt(conversation_id, pending_turn.turn_id);
  if (attempt_number > max_send_attempts) {
    turn_log.error(`turn abandoned — send attempts exhausted (limit ${max_send_attempts})`);
    // Same empty-transcript shape as a request-level failure: nothing was ever exchanged, so replay skips the turn for free while the notice card explains the abandonment. No artificial thinking delay — no request was made, and an honest instant resolution beats a staged wait.
    await store_resolved_failure(conversation_id, pending_turn.turn_id, {
      resolved_status: { status: "send_attempts_exhausted", attempt_limit: max_send_attempts },
      messages: [],
      message_id: null,
    });
    return { kind: "resolved_failure" };
  }

  const active_conversation = await read_active_conversation();
  const conversation_opening = active_conversation ? [active_conversation.conversation_opening] : [];
  const prior_complete_turns = (active_conversation?.turns ?? []).filter(
    (turn) => turn.turn_status !== "awaiting_reply" && turn.turn_id !== pending_turn.turn_id,
  );

  const current_user = read_current_user();
  if (!current_user) {
    return { kind: "could_not_start", detail: "No current user for this turn." };
  }

  const realm_bundle_for_turn =
    selected_intent.intent_id === "clouds_in_the_sky" ? clouds_realm_tool_bundle : realm_tool_bundle;
  // The read tools ride every conversation turn on their descriptions alone; the write tools ride only the history intent's turn, whose prose asks for them.
  const history_write_bundles =
    selected_intent.intent_id === "talked_about"
      ? [conversation_history_write_tool_bundle(current_user.user_id, conversation_id)]
      : [];

  // One read per turn: the log line, the diagnostics entry, and the request must describe the same
  // values even if the setting changes while the turn runs.
  const selected_model = read_selected_otis_model();
  const selected_effort = read_selected_reasoning_effort();

  turn_log.log(
    `turn start — intent=${selected_intent.intent_id} model=${selected_model} effort=${selected_effort} thinking=${otis_thinking_type}`,
  );
  log_turn_start({
    label: `conversation ${conversation_id}`,
    intent_id: selected_intent.intent_id,
    model: selected_model,
    reasoning_effort: selected_effort,
    thinking_type: otis_thinking_type,
    user_prompt: pending_turn.user_prompt,
  });

  const new_user_message = compose_new_user_message(pending_turn.user_prompt);

  let outcome: Otis_reply_outcome;
  let recall_message: Message_param | null = null;
  if (thinking_visuals_debug_mode_active()) {
    outcome = await resolve_thinking_visuals_debug_outcome();
  } else {
    const replayed_turns = replayed_prefix_from_turns(prior_complete_turns);
    const user_context = await build_user_context_for_current_user();
    recall_message = recall_message_to_append(render_recall_message(user_context), replayed_turns);
    outcome = await run_otis_turn({
      api_key,
      prose_layers: build_prose_layers(selected_intent),
      language_hint: user_context.language_hint,
      conversation_opening,
      recall_message,
      replayed_turns,
      new_user_message,
      tool_bundles: [
        ...otis_tool_bundles(current_user.user_id),
        conversation_history_read_tool_bundle(current_user.user_id, conversation_id),
        otis_manual_tool_bundle,
        ...history_write_bundles,
        ruse_generator_tool_bundle(api_key),
        realm_bundle_for_turn,
        { tools: code_execution_native_tools },
      ],
      model: selected_model,
      max_tokens: otis_model_max_tokens,
      reasoning_effort: selected_effort,
      thinking_type: otis_thinking_type,
      usage_context: { purpose: "conversation_turn", conversation_id },
    });
  }
  const turn_messages = compose_turn_transcript(recall_message, new_user_message, outcome);
  await write_tool_results_for_turn(pending_turn.turn_id, outcome.entries);
  if (outcome.status !== "reply_ready") {
    const failure_detail = describe_reply_failure(outcome);
    turn_log.error(`turn failed — ${failure_detail}`);
    log_turn_outcome(failure_detail);
    await apply_artificial_thinking_delay();
    await store_resolved_failure(conversation_id, pending_turn.turn_id, {
      resolved_status: to_stored_reply_status(outcome),
      messages: turn_messages,
      message_id: outcome.message_id,
    });
    return { kind: "resolved_failure" };
  }
  turn_log.log(`turn ready — ${preview_for_log(outcome.reply_text, 120)}`);
  log_turn_outcome("reply_ready");

  if (!thinking_visuals_debug_mode_active()) {
    await apply_artificial_thinking_delay();
  }

  await store_reply_awaiting_reveal(conversation_id, pending_turn.turn_id, {
    messages: turn_messages,
    message_id: outcome.message_id,
  });
  return { kind: "reply_ready" };
}

// Entries and reply text are dropped here — they persist separately (tool_results side table) and are recovered from the transcript at render time.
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

// Typed structurally, not against Stored_turn, so meet-Otis's Stored_meeting_turn — same messages field, different shape — replays through this same function.
export function replayed_prefix_from_turns(prior_turns: { messages?: Message_param[] }[]): Message_param[] {
  return prior_turns.flatMap((turn) => turn.messages ?? []);
}

// message_id is null only on the request-failure arms of Otis_reply_outcome — nothing was exchanged there, so replay skips the turn for free.
export function compose_turn_transcript(
  recall_message_to_append: Message_param | null,
  new_user_message: Message_param,
  outcome: Otis_reply_outcome,
): Message_param[] {
  if (outcome.message_id === null) return [];
  return [
    ...(recall_message_to_append ? [recall_message_to_append] : []),
    new_user_message,
    ...outcome.messages,
  ];
}

// Escaped so no stray <shown_in_chat> marker survives. Person and notebook state ride the recall message, the language hint the system prompt — this carries only the prompt.
export function compose_new_user_message(new_user_prompt: string): Message_param {
  return { role: "user", content: escape_shown_in_chat_markers(new_user_prompt) };
}
