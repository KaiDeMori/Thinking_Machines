import type Anthropic from "@anthropic-ai/sdk";

import { describe_reply_failure, otis_no_text_reply_notice } from "../anthropic/anthropic_client_seam";
import {
  otis_model,
  otis_reasoning_effort,
  otis_thinking_type,
} from "../anthropic/anthropic_models";
import { create_logger, preview_for_log } from "../diagnostics/otis_log";
import { apply_artificial_thinking_delay } from "../dev/artificial_thinking_delay";
import type { Otis_prose_layers } from "./otis_prompt_assembler";
import { clouds_realm_tool_bundle, realm_tool_bundle } from "./realm_tools";
import { run_otis_turn } from "./run_otis_turn";
import { otis_character_layer, otis_notebook_stance_layer, type Available_intent } from "./otis_prose_layers";
import { ruse_generator_tool_bundle } from "./ruse_generator_tool";
import { escape_shown_in_chat_markers } from "./shown_in_chat";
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
  type Stored_turn,
} from "../storage/topic_store";

const otis_reply_max_tokens = 4096;

const turn_log = create_logger("turn");

export async function execute_pending_turn(
  api_key: string,
  pending_turn: Stored_turn,
  selected_intent: Available_intent,
  topic_id: string,
): Promise<{ success: boolean; error_detail?: string }> {
  const active_topic = await read_active_topic();
  const prior_complete_turns = (active_topic?.turns ?? []).filter(
    (turn) => turn.turn_status !== "awaiting_reply" && turn.turn_id !== pending_turn.turn_id,
  );

  const current_user = read_current_user();
  if (!current_user) {
    return { success: false, error_detail: "No current user for this turn." };
  }

  const realm_bundle_for_turn =
    selected_intent.intent_id === "clouds_in_the_sky" ? clouds_realm_tool_bundle : realm_tool_bundle;

  turn_log.log(
    `turn start — intent=${selected_intent.intent_id} model=${otis_model} effort=${otis_reasoning_effort} thinking=${otis_thinking_type}`,
  );

  const outcome = await run_otis_turn({
    api_key,
    prose_layers: build_prose_layers(selected_intent),
    conversation: build_conversation(prior_complete_turns, pending_turn.user_prompt),
    tool_bundles: [
      ...otis_tool_bundles(current_user.user_id),
      ruse_generator_tool_bundle(api_key),
      realm_bundle_for_turn,
    ],
    model: otis_model,
    max_tokens: otis_reply_max_tokens,
    reasoning_effort: otis_reasoning_effort,
    thinking_type: otis_thinking_type,
  });
  if (outcome.status !== "reply_ready") {
    const failure_detail = describe_reply_failure(outcome);
    turn_log.error(`turn failed — ${failure_detail}`);
    return { success: false, error_detail: failure_detail };
  }
  turn_log.log(`turn ready — ${preview_for_log(outcome.reply_text, 120)}`);

  await apply_artificial_thinking_delay();

  await store_reply_awaiting_reveal(
    topic_id,
    pending_turn.turn_id,
    outcome.reply_text || otis_no_text_reply_notice,
    outcome.entries,
  );
  return { success: true };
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
): Anthropic.MessageParam[] {
  const conversation: Anthropic.MessageParam[] = [];
  for (const turn of prior_turns) {
    if (!turn.otis_reply) continue;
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
            // The entry renderer owns its own escaping (it emits real markers via wrap_shown_in_chat),
            // so its output is not re-escaped here — that would neutralize the very markers it produced.
            content: render_entry_to_otis(entry, registry),
            is_error: entry.result.outcome === "error",
          },
        ],
      });
    });
    conversation.push({ role: "assistant", content: escape_shown_in_chat_markers(turn.otis_reply) });
  }
  conversation.push({ role: "user", content: escape_shown_in_chat_markers(new_user_prompt) });
  return conversation;
}

// A replayed tool call is context-only — never re-executed — so neutralizing a stray marker in its
// arguments is safe: escaping over the serialized form can only touch string values (the tag is
// never a JSON key or structural token), and the escaped form introduces no `"` or `\`, so the JSON
// stays valid and round-trips.
function escape_call_input(call_input: unknown): unknown {
  return JSON.parse(escape_shown_in_chat_markers(JSON.stringify(call_input)));
}
