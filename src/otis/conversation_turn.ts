import { describe_reply_failure, type Otis_reply_outcome } from "../anthropic/anthropic_client_seam";
import {
  code_execution_native_tools,
  context_window_tokens_by_otis_model,
  otis_model_max_tokens,
  otis_thinking_type,
} from "../anthropic/anthropic_models";
import type { Message_param } from "../anthropic/anthropic_types";
import { conversation_history_read_tool_bundle } from "../conversation_history/conversation_history_read_tools";
import { conversation_history_write_tool_bundle } from "../conversation_history/conversation_history_write_tools";
import { create_logger, preview_for_log } from "../diagnostics/otis_log";
import { log_turn_outcome, log_turn_start, set_log_key } from "../diagnostics/file_log";
import { apply_artificial_thinking_delay } from "../dev/artificial_thinking_delay";
import { cache_check_observer, expect_cache } from "../dev/cache_check";
import { resolve_thinking_visuals_debug_outcome, thinking_visuals_debug_mode_active } from "../dev/thinking_visuals_debug_mode";
import { calm_text_tool_bundle } from "./calm_text_tools";
import { self_flow_tool_bundle } from "./self_flow_tools";
import type { Otis_prose_layers } from "./otis_prompt_assembler";
import { otis_manual_tool_bundle } from "./otis_manual_tool";
import { build_recall_context } from "./recall_context";
import { online_coupled_realm_tool_bundle } from "./realm_tools";
import { run_otis_turn } from "./run_otis_turn";
import {
  otis_calm_tools_layer,
  otis_character_layer,
  otis_notebook_stance_layer,
  type Available_intent,
} from "./otis_prose_layers";
import { ruse_generator_tool_bundle } from "./ruse_generator_tool";
import { escape_on_screen_markers } from "./on_screen";
import { render_message_timestamp_block } from "./message_timestamp";
import {
  crossed_context_window_mark,
  render_context_window_block,
  type Context_window_mark,
} from "./context_window_mark";
import { to_reply_failure, type Reply_failure } from "./system_notices";
import { otis_tool_bundles } from "./tool_composition";
import { create_turn_write_set } from "./turn_write_set";
import {
  read_cache_enabled,
  read_cache_TTL,
  read_default_conversation_settings,
  resolve_stored_otis_model,
} from "../storage/technical_config_storage";
import { read_language } from "../storage/preference_store";
import { language_hint_for_locale } from "../localisation/language_hint";
import { recall_message_to_append, render_recall_message } from "./recall_message";
import { read_conversation_by_id, type Stored_turn } from "../storage/conversation_store";
import { commit_conversation_turn } from "../storage/conversation_turn_commit";
import { to_stored_tool_results } from "../storage/tool_result_store";
import { remove_unsent_prompt } from "../storage/unsent_prompt_store";
import { begin_unload_guard, end_unload_guard } from "../ui/unload_guard";

const turn_log = create_logger("turn");

export type Conversation_turn_result =
  | { kind: "reply_ready" }
  | { kind: "reply_failed"; reply_failure: Reply_failure }
  | { kind: "could_not_complete"; detail: string };

export type Conversation_turn_failure = Exclude<Conversation_turn_result, { kind: "reply_ready" }>;

export interface Registered_conversation_turn {
  readonly result: Promise<Conversation_turn_result>;
  readonly settled: boolean;
  // The moment the turn was sent, the same moment its message timestamp and `created_at` name; the cache clock counts from it while the turn runs.
  readonly sent_at: Date;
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
  // One read of the clock per turn: the message timestamp and `created_at` name this moment.
  const sent_at = new Date();
  const entry: Registered_conversation_turn = {
    sent_at,
    result: run_conversation_turn({ ...parts, sent_at }).then((turn_result) => {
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
  sent_at: Date;
}): Promise<Conversation_turn_result> {
  begin_unload_guard();
  try {
    set_log_key(parts.conversation_id);
    const turn_id = crypto.randomUUID();
    // The one read of the clock for this turn, taken by start_conversation_turn: the message timestamp and `created_at` name the same moment.
    const sent_at = parts.sent_at;
    const created_at = sent_at.toISOString();
    // The cache TTL this request goes out with, read once here and stored on the turn, so the cache clock counts the length the request had, not the setting of a later day. run_otis_turn reads the same setting for the request itself.
    const cache_TTL = read_cache_enabled() ? read_cache_TTL() : undefined;

    const conversation = await read_conversation_by_id(parts.conversation_id);
    if (!conversation) {
      return { kind: "could_not_complete", detail: `No conversation found for id "${parts.conversation_id}".` };
    }
    const conversation_opening = [conversation.conversation_opening];

    const write_set = create_turn_write_set();

    // The read tools ride every conversation turn on their descriptions alone; the write tools ride only the history intent's turn, whose prose asks for them.
    const history_write_bundles =
      parts.intent.intent_id === "talked_about"
        ? [conversation_history_write_tool_bundle(parts.conversation_id, write_set)]
        : [];

    // One resolution and one read per turn: the log line, the diagnostics entry, and the request must describe the same values even if the app's selection changes while the turn runs. The model is the conversation's, from its settings, and every request inside the turn runs on it; the effort is still the app's selection.
    const conversation_model = resolve_stored_otis_model(conversation.settings.model);
    const selected_effort = read_default_conversation_settings().reasoning_effort;

    turn_log.log(
      `turn start — intent=${parts.intent.intent_id} model=${conversation_model} effort=${selected_effort} thinking=${otis_thinking_type}`,
    );
    log_turn_start({
      label: `conversation ${parts.conversation_id}`,
      intent_id: parts.intent.intent_id,
      model: conversation_model,
      reasoning_effort: selected_effort,
      thinking_type: otis_thinking_type,
      user_prompt: parts.user_prompt,
    });

    // Computed from the sizes stored on the turns alone, against the window of the model this turn runs on; the mark rides the stored transcript like the timestamp, so it replays.
    const context_window_mark = crossed_context_window_mark(
      conversation.turns.map((turn) => turn.request_tokens),
      context_window_tokens_by_otis_model[conversation_model],
    );
    const new_user_message = compose_new_user_message(parts.user_prompt, sent_at, context_window_mark);

    let outcome: Otis_reply_outcome;
    let recall_message: Message_param | null = null;
    if (thinking_visuals_debug_mode_active()) {
      outcome = await resolve_thinking_visuals_debug_outcome();
    } else {
      const replayed_turns = replayed_prefix_from_turns(conversation.turns);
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
          self_flow_tool_bundle(parts.conversation_id, write_set, parts.api_key, conversation_model),
          calm_text_tool_bundle(parts.conversation_id, write_set, parts.api_key, conversation_model),
          ...history_write_bundles,
          ruse_generator_tool_bundle(parts.api_key, conversation_model),
          online_coupled_realm_tool_bundle(parts.api_key, conversation_model),
          { tools: code_execution_native_tools },
        ],
        model: conversation_model,
        max_tokens: otis_model_max_tokens,
        reasoning_effort: selected_effort,
        thinking_type: otis_thinking_type,
        usage_context: { purpose: "conversation_turn", conversation_id: parts.conversation_id },
        // The cache check: what the clock said before this send, judged against the first response, in the console.
        observe_response: cache_check_observer(expect_cache(conversation, sent_at)),
      });
    }

    if (outcome.status !== "reply_ready") {
      const failure_detail = describe_reply_failure(outcome);
      turn_log.error(`turn failed — ${failure_detail}`);
      log_turn_outcome(failure_detail);
      await apply_artificial_thinking_delay();
      return { kind: "reply_failed", reply_failure: to_reply_failure(outcome) };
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
      ...(outcome.request_tokens === undefined ? {} : { request_tokens: outcome.request_tokens }),
      ...(outcome.first_round_request_tokens === undefined
        ? {}
        : { first_round_request_tokens: outcome.first_round_request_tokens }),
      ...(outcome.round_count === undefined ? {} : { round_count: outcome.round_count }),
      ...(cache_TTL === undefined ? {} : { cache_TTL }),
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

export function build_prose_layers(selected_intent: Available_intent): Otis_prose_layers {
  return {
    character: otis_character_layer,
    intent: selected_intent.intent_layer,
    notebook_stance: otis_notebook_stance_layer,
    calm_tools: otis_calm_tools_layer,
  };
}

// Typed structurally, not against Stored_turn, so meet-Otis's Stored_meeting_turn — same messages field, different shape — replays through this same function.
export function replayed_prefix_from_turns(prior_turns: { messages: Message_param[] }[]): Message_param[] {
  return prior_turns.flatMap((turn) => turn.messages);
}

export function compose_turn_transcript(
  recall_message_to_append: Message_param | null,
  new_user_message: Message_param,
  outcome: Extract<Otis_reply_outcome, { status: "reply_ready" }>,
): Message_param[] {
  return [
    ...(recall_message_to_append ? [recall_message_to_append] : []),
    new_user_message,
    ...outcome.messages,
  ];
}

// Escaped so no stray <on_screen> marker survives. Person and notebook state ride the recall message, the language hint the system prompt — this carries the prompt, behind the block that stamps the time it was sent, and that block behind the context window block when the newest turn crossed a mark. Meet-Otis passes no mark.
export function compose_new_user_message(
  new_user_prompt: string,
  sent_at: Date,
  context_window_mark: Context_window_mark | null = null,
): Message_param {
  const prompt = escape_on_screen_markers(new_user_prompt);
  return {
    role: "user",
    content: [
      ...(context_window_mark === null ? [] : [render_context_window_block(context_window_mark)]),
      render_message_timestamp_block(sent_at),
      { type: "text", text: prompt },
    ],
  };
}
