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
import { build_recall_context } from "./recall_context";
import { clouds_realm_tool_bundle, realm_tool_bundle } from "./realm_tools";
import { run_otis_turn } from "./run_otis_turn";
import { otis_character_layer, otis_notebook_stance_layer, type Available_intent } from "./otis_prose_layers";
import { ruse_generator_tool_bundle } from "./ruse_generator_tool";
import { escape_shown_in_chat_markers } from "./shown_in_chat";
import { otis_tool_bundles } from "./tool_composition";
import { create_turn_write_set } from "./turn_write_set";
import {
  read_selected_otis_model,
  read_selected_reasoning_effort,
} from "../storage/technical_config_storage";
import { read_current_user } from "../storage/user_store";
import { read_language } from "../storage/preference_store";
import { language_hint_for_locale } from "../localisation/language_hint";
import { recall_message_to_append, render_recall_message } from "./recall_message";
import {
  read_conversation_by_id,
  type Stored_reply_status,
  type Stored_turn,
} from "../storage/conversation_store";
import { commit_conversation_turn } from "../storage/conversation_turn_commit";
import { to_stored_tool_results } from "../storage/tool_result_store";
import { remove_unsent_prompt } from "../storage/unsent_prompt_store";
import { begin_unload_guard, end_unload_guard } from "../ui/unload_guard";

const turn_log = create_logger("turn");

export type Conversation_turn_result =
  | { kind: "reply_ready" }
  | { kind: "reply_failed"; reply_status: Stored_reply_status }
  | { kind: "could_not_complete"; detail: string };

export type Conversation_turn_failure = Exclude<Conversation_turn_result, { kind: "reply_ready" }>;

export interface Registered_conversation_turn {
  readonly result: Promise<Conversation_turn_result>;
  readonly settled: boolean;
}

// A failure stays registered after it settles, so a person who went elsewhere during the turn still sees it when they come back to the conversation.
const registered_conversation_turns = new Map<string, Registered_conversation_turn>();

/**
 * Starts a conversation turn in the background, registered under the conversation id; the caller does not await the result.
 * The guarded span covers the model request, the tool loop, the artificial thinking delay, and the persistence writes: leaving the page anywhere inside it discards an already-paid reply that is not yet stored, and a reload in flight is a failed turn, never a resend.
 * The turn is binary: a reply commits the turn and every staged write in one transaction, and anything else writes nothing at all.
 */
export function start_conversation_turn(parts: {
  api_key: string;
  conversation_id: string;
  intent: Available_intent;
  user_prompt: string;
}): void {
  const existing_entry = registered_conversation_turns.get(parts.conversation_id);
  if (existing_entry && !existing_entry.settled) return;

  let has_settled = false;
  const entry: Registered_conversation_turn = {
    result: run_conversation_turn(parts).then((turn_result) => {
      has_settled = true;
      if (turn_result.kind === "reply_ready" && registered_conversation_turns.get(parts.conversation_id) === entry) {
        registered_conversation_turns.delete(parts.conversation_id);
      }
      return turn_result;
    }),
    get settled() {
      return has_settled;
    },
  };
  registered_conversation_turns.set(parts.conversation_id, entry);
}

// The running turn for this conversation, or a settled failure the page has not shown yet.
export function registered_conversation_turn(conversation_id: string): Registered_conversation_turn | null {
  return registered_conversation_turns.get(conversation_id) ?? null;
}

export function dismiss_conversation_turn_failure(conversation_id: string): void {
  const entry = registered_conversation_turns.get(conversation_id);
  if (entry?.settled) registered_conversation_turns.delete(conversation_id);
}

async function run_conversation_turn(parts: {
  api_key: string;
  conversation_id: string;
  intent: Available_intent;
  user_prompt: string;
}): Promise<Conversation_turn_result> {
  begin_unload_guard();
  try {
    set_log_key(parts.conversation_id);
    const turn_id = crypto.randomUUID();
    const created_at = new Date().toISOString();

    const conversation = await read_conversation_by_id(parts.conversation_id);
    if (!conversation) {
      return { kind: "could_not_complete", detail: `No conversation found for id "${parts.conversation_id}".` };
    }
    const conversation_opening = [conversation.conversation_opening];
    const prior_complete_turns = conversation.turns.filter((turn) => turn.turn_status !== "awaiting_reply");

    if (!read_current_user()) {
      return { kind: "could_not_complete", detail: "No current user for this turn." };
    }

    const write_set = create_turn_write_set();

    const realm_bundle_for_turn =
      parts.intent.intent_id === "clouds_in_the_sky" ? clouds_realm_tool_bundle : realm_tool_bundle;
    // The read tools ride every conversation turn on their descriptions alone; the write tools ride only the history intent's turn, whose prose asks for them.
    const history_write_bundles =
      parts.intent.intent_id === "talked_about"
        ? [conversation_history_write_tool_bundle(parts.conversation_id, write_set)]
        : [];

    // One read per turn: the log line, the diagnostics entry, and the request must describe the same values even if the setting changes while the turn runs.
    const selected_model = read_selected_otis_model();
    const selected_effort = read_selected_reasoning_effort();

    turn_log.log(
      `turn start — intent=${parts.intent.intent_id} model=${selected_model} effort=${selected_effort} thinking=${otis_thinking_type}`,
    );
    log_turn_start({
      label: `conversation ${parts.conversation_id}`,
      intent_id: parts.intent.intent_id,
      model: selected_model,
      reasoning_effort: selected_effort,
      thinking_type: otis_thinking_type,
      user_prompt: parts.user_prompt,
    });

    const new_user_message = compose_new_user_message(parts.user_prompt);

    let outcome: Otis_reply_outcome;
    let recall_message: Message_param | null = null;
    if (thinking_visuals_debug_mode_active()) {
      outcome = await resolve_thinking_visuals_debug_outcome();
    } else {
      const replayed_turns = replayed_prefix_from_turns(prior_complete_turns);
      const recall_context = await build_recall_context();
      recall_message = recall_message_to_append(render_recall_message(recall_context), replayed_turns);
      outcome = await run_otis_turn({
        api_key: parts.api_key,
        prose_layers: build_prose_layers(parts.intent),
        language_hint: language_hint_for_locale(read_language()),
        conversation_opening,
        recall_message,
        replayed_turns,
        new_user_message,
        tool_bundles: [
          ...otis_tool_bundles(write_set),
          conversation_history_read_tool_bundle(parts.conversation_id, write_set),
          otis_manual_tool_bundle,
          ...history_write_bundles,
          ruse_generator_tool_bundle(parts.api_key),
          realm_bundle_for_turn,
          { tools: code_execution_native_tools },
        ],
        model: selected_model,
        max_tokens: otis_model_max_tokens,
        reasoning_effort: selected_effort,
        thinking_type: otis_thinking_type,
        usage_context: { purpose: "conversation_turn", conversation_id: parts.conversation_id },
      });
    }

    if (outcome.status !== "reply_ready") {
      const failure_detail = describe_reply_failure(outcome);
      turn_log.error(`turn failed — ${failure_detail}`);
      log_turn_outcome(failure_detail);
      await apply_artificial_thinking_delay();
      return { kind: "reply_failed", reply_status: to_stored_reply_status(outcome) };
    }
    turn_log.log(`turn ready — ${preview_for_log(outcome.reply_text, 120)}`);
    log_turn_outcome("reply_ready");

    if (!thinking_visuals_debug_mode_active()) {
      await apply_artificial_thinking_delay();
    }

    const turn: Stored_turn = {
      turn_id,
      intent_id: parts.intent.intent_id,
      user_prompt: parts.user_prompt,
      turn_status: "ready_to_reveal",
      created_at,
      messages: compose_turn_transcript(recall_message, new_user_message, outcome),
      message_id: outcome.message_id,
    };
    await commit_conversation_turn({
      conversation_id: parts.conversation_id,
      turn,
      tool_results: to_stored_tool_results(turn_id, outcome.entries),
      staged_steps: write_set.staged_steps(),
    });
    remove_unsent_prompt(parts.conversation_id);
    return { kind: "reply_ready" };
  } catch (caught_error) {
    return {
      kind: "could_not_complete",
      detail: caught_error instanceof Error ? caught_error.message : String(caught_error),
    };
  } finally {
    end_unload_guard();
  }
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
