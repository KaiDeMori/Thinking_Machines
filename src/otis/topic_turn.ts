import { describe_reply_failure, type Otis_reply_outcome } from "../anthropic/anthropic_client_seam";
import {
  code_execution_native_tools,
  otis_model,
  otis_reasoning_effort,
  otis_thinking_type,
} from "../anthropic/anthropic_models";
import type { Message_param, Text_block_param, Tool_use_block_param } from "../anthropic/anthropic_types";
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
import { otis_tool_bundles } from "./tool_composition";
import { read_current_user } from "../storage/user_store";
import { person_information_heading } from "../storage/person_information_store";
import {
  read_active_topic,
  store_reply_awaiting_reveal,
  store_resolved_failure,
  type Stored_reply_status,
  type Stored_turn,
} from "../storage/topic_store";
import { write_tool_results_for_turn } from "../storage/tool_result_store";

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
    language_hint: user_context.language_hint,
    replayed_prefix: replayed_prefix_from_turns(prior_complete_turns),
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
  const turn_messages = compose_turn_transcript(new_user_message, outcome);
  await write_tool_results_for_turn(pending_turn.turn_id, outcome.entries);
  if (outcome.status !== "reply_ready") {
    const failure_detail = describe_reply_failure(outcome);
    turn_log.error(`turn failed — ${failure_detail}`);
    log_turn_outcome(failure_detail);
    await apply_artificial_thinking_delay();
    await store_resolved_failure(topic_id, pending_turn.turn_id, {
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
    messages: turn_messages,
    message_id: outcome.message_id,
  });
  return { kind: "reply_ready" };
}

// Maps a resolved failure Otis_reply_outcome to its persisted form — dropping the entries (they
// persist separately in the tool_results side table) and the reply text (it is recovered from the
// transcript at render time, however partial).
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

// Replay is direct concatenation of each prior turn's own stored transcript, in order — nothing
// rebuilt, nothing re-escaped or re-rendered. A turn that stored an empty transcript
// (compose_turn_transcript below — a request failure with no response) contributes nothing and
// drops out of the prefix for free (planning/Conversation_History_and_Caching_implementation_plan.md, Step 5).
export function replayed_prefix_from_turns(prior_turns: Stored_turn[]): Message_param[] {
  return prior_turns.flatMap((turn) => turn.messages ?? []);
}

// A turn's stored transcript is new_user_message followed by everything the model actually
// exchanged — except when no response came back at all. message_id is null on exactly the four
// request-failure arms of Otis_reply_outcome (anthropic_client_seam.ts); since nothing was
// exchanged there, nothing is stored, and replay's concatenation skips the turn for free.
export function compose_turn_transcript(
  new_user_message: Message_param,
  outcome: Otis_reply_outcome,
): Message_param[] {
  return outcome.message_id === null ? [] : [new_user_message, ...outcome.messages];
}

// What the UI shows as Otis's reply: the text blocks of the turn's closing assistant message,
// joined and trimmed the same way extract_all_text does in anthropic_client_seam.ts, so the
// recovered string matches what was previously stored verbatim. The closing assistant message is
// not always the transcript's last element — tool_rounds_exhausted trails it with a synthetic
// user tool_result (Step 2) — so this searches from the end rather than reading the last entry.
export function reply_text_of_transcript(messages: Message_param[]): string {
  const closing_assistant_message = [...messages].reverse().find((message) => message.role === "assistant");
  if (!closing_assistant_message) return "";
  const content = closing_assistant_message.content;
  if (typeof content === "string") return content.trim();
  return content
    .filter((block): block is Text_block_param => block.type === "text")
    .map((block) => block.text)
    .join("\n")
    .trim();
}

// The order tool statements render in: the model's own call order, not the side table's storage
// order (its key is the model's random tool_use_id, not a sequence).
export function tool_use_ids_in_transcript_order(messages: Message_param[]): string[] {
  return messages.flatMap((message) => {
    if (typeof message.content === "string") return [];
    return message.content
      .filter((block): block is Tool_use_block_param => block.type === "tool_use")
      .map((block) => block.id);
  });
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
