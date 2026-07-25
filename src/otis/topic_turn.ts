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
import { build_user_context_for_current_user, type Otis_user_context } from "./otis_user_context";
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
import { person_information_heading } from "../storage/person_information_store";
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

  const user_context = await build_user_context_for_current_user();
  const new_user_message = compose_new_user_message(pending_turn.user_prompt, user_context);

  const outcome = await run_otis_turn({
    api_key,
    prose_layers: build_prose_layers(selected_intent),
    replayed_prefix: build_conversation(prior_complete_turns),
    new_user_message,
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
  // The stored transcript starts from the same new_user_message value sent in the request, so no
  // slicing is needed to recover it back out of the request array.
  const turn_messages = [new_user_message, ...outcome.messages];
  if (outcome.status !== "reply_ready") {
    const failure_detail = describe_reply_failure(outcome);
    turn_log.error(`turn failed — ${failure_detail}`);
    log_turn_outcome(failure_detail);
    await apply_artificial_thinking_delay();
    await store_resolved_failure(topic_id, pending_turn.turn_id, {
      otis_reply: outcome.status === "reply_truncated" ? outcome.reply_text : null,
      tool_entries: outcome.entries,
      resolved_status: to_stored_reply_status(outcome),
      messages: turn_messages,
      message_id: outcome.message_id,
    });
    return { kind: "resolved_failure" };
  }
  turn_log.log(`turn ready — ${preview_for_log(outcome.reply_text, 120)}`);
  log_turn_outcome("reply_ready");

  await apply_artificial_thinking_delay();

  await store_reply_awaiting_reveal(topic_id, pending_turn.turn_id, {
    otis_reply: outcome.reply_text,
    tool_entries: outcome.entries,
    messages: turn_messages,
    message_id: outcome.message_id,
  });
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

// Reconstructs the replayed prefix from prior turns only — the new user message is a separate
// value (compose_new_user_message), owned by the caller so it can be reused for both the request
// and the stored transcript (planning/Conversation_History_and_Caching_implementation_plan.md, Step 4).
export function build_conversation(
  prior_turns: Stored_turn[],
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
          { type: "tool_use", id: synthetic_id, name: entry.tool_name, input: entry.call_input },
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
  return conversation;
}

// The request-time home of the outgoing user message: the escape that guarantees no stray
// <shown_in_chat> marker survives, and the volatile person/notebook context riding alongside the
// person's own words rather than fixed in the system prompt (otis/notebook_stance.md).
export function compose_new_user_message(
  new_user_prompt: string,
  user_context: Otis_user_context,
): Message_param {
  const escaped_prompt = escape_shown_in_chat_markers(new_user_prompt);
  const context_section = render_user_context_section(user_context);
  if (context_section === null) {
    return { role: "user", content: escaped_prompt };
  }
  return {
    role: "user",
    content: [
      { type: "text", text: context_section },
      { type: "text", text: escaped_prompt },
    ],
  };
}

function render_user_context_section(user_context: Otis_user_context): string | null {
  const lines: string[] = [];

  // Renders whenever the record exists, even when the body is empty (person_information is "" not
  // null), so the heading is always present once a record exists — person_information and the page
  // titles are Otis-authored (user-influenced), so their markers are escaped; the app-authored
  // heading and framing are not.
  if (user_context.person_information !== null) {
    const body = user_context.person_information.trim() || "(empty — nothing written here yet)";
    lines.push(`# ${person_information_heading}`, escape_shown_in_chat_markers(body));
  }
  if (user_context.notebook_page_titles && user_context.notebook_page_titles.length > 0) {
    lines.push(
      "# Other notebook pages you have opened",
      user_context.notebook_page_titles
        .map((title) => `- ${escape_shown_in_chat_markers(title)}`)
        .join("\n"),
    );
  }
  if (user_context.language_hint?.trim()) {
    lines.push(
      `Preferred reply language (a soft hint, mixed-mode welcome): ${user_context.language_hint.trim()}`,
    );
  }

  return lines.length > 0 ? lines.join("\n\n") : null;
}
