import type Anthropic from "@anthropic-ai/sdk";

import { otis_no_text_reply_notice, run_otis_tool_turn } from "../anthropic/anthropic_client_seam";
import {
  otis_model,
  otis_reasoning_effort,
  otis_thinking_type,
} from "../anthropic/anthropic_models";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { create_logger } from "../diagnostics/otis_log";
import { apply_artificial_thinking_delay } from "../dev/artificial_thinking_delay";
import { assemble_otis_prompt, type Otis_prose_layers } from "../otis/otis_prompt_assembler";
import { build_user_context_for_current_user } from "../otis/otis_user_context";
import { notebook_tool_bundle } from "../otis/notebook_tools";
import { person_information_tool_bundle } from "../otis/person_information_tool";
import { clouds_realm_tool_bundle, realm_tool_bundle } from "../otis/realm_tools";
import { compose_tool_bundles } from "../otis/tool_composition";
import {
  otis_character_layer,
  otis_notebook_stance_layer,
  type Available_intent,
} from "../otis/otis_prose_layers";
import { read_stored_api_key } from "../storage/technical_config_storage";
import { read_current_user } from "../storage/user_store";
import {
  clear_turn_draft,
  read_turn_draft,
  save_turn_draft,
} from "../storage/session_state_store";
import {
  append_turn_to_topic,
  build_pending_turn_record,
  read_active_topic,
  store_reply_awaiting_reveal,
  type Stored_turn,
} from "../storage/topic_store";
import type { Topic_session } from "./topic_session";

const otis_reply_max_tokens = 4096;
const autosave_idle_milliseconds = 1000;

const turn_log = create_logger("turn");

export interface Prompt_box_config {
  get_session: () => Topic_session | null;
  on_turn_sent: () => void;
  on_reply_ready?: () => Promise<void>;
  on_reply_failed?: (detail: string) => void;
  execute_request_on_send?: boolean;
}

export interface Prompt_box {
  container: HTMLElement;
  set_send_enabled: (enabled: boolean) => void;
  focus_input: () => void;
  show_first_words_invitation: (show: boolean) => void;
}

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

  const { tools, dispatch } = compose_tool_bundles([
    notebook_tool_bundle(current_user.user_id),
    person_information_tool_bundle(current_user.user_id),
    realm_bundle_for_turn,
  ]);

  const request = assemble_otis_prompt({
    prose_layers: build_prose_layers(selected_intent),
    user_context: await build_user_context_for_current_user(),
    conversation: build_conversation(prior_complete_turns, pending_turn.user_prompt),
    model: otis_model,
    max_tokens: otis_reply_max_tokens,
    reasoning_effort: otis_reasoning_effort,
    thinking_type: otis_thinking_type,
    tools,
  });

  turn_log.log("turn start", {
    intent: selected_intent.intent_id,
    model: otis_model,
    effort: otis_reasoning_effort,
    thinking: otis_thinking_type,
    tools: tools.map((tool) => tool.name),
  });

  const outcome = await run_otis_tool_turn(api_key, request, dispatch);
  if (outcome.status !== "reply_ready") {
    turn_log.error("turn failed", { detail: outcome.detail });
    return { success: false, error_detail: outcome.detail };
  }
  turn_log.log("turn ready", { reply_length: outcome.reply_text.length });

  await apply_artificial_thinking_delay();

  await store_reply_awaiting_reveal(
    topic_id,
    pending_turn.turn_id,
    outcome.reply_text || otis_no_text_reply_notice,
  );
  return { success: true };
}

export function create_prompt_box(config: Prompt_box_config): Prompt_box {
  const { get_session, on_turn_sent, on_reply_ready, on_reply_failed, execute_request_on_send = true } = config;

  const text = current_UI_strings();

  const container = document.createElement("div");

  const prompt_input = document.createElement("textarea");
  prompt_input.rows = 4;
  prompt_input.cols = 60;
  prompt_input.placeholder = text.prompt_box.first_words_placeholder;
  prompt_input.spellcheck = false;

  const send_button = document.createElement("button");
  send_button.type = "button";
  send_button.textContent = text.prompt_box.send;
  send_button.dataset.submitShortcut = "";

  const status_line = document.createElement("p");

  const saved_draft = read_turn_draft();
  if (saved_draft) prompt_input.value = saved_draft;

  let autosave_timer: ReturnType<typeof setTimeout> | null = null;

  prompt_input.addEventListener("input", () => {
    if (autosave_timer !== null) clearTimeout(autosave_timer);
    autosave_timer = setTimeout(() => {
      void autosave_draft();
    }, autosave_idle_milliseconds);
  });

  send_button.addEventListener("click", () => {
    void handle_send();
  });

  container.append(prompt_input, document.createElement("br"), send_button, status_line);

  async function autosave_draft(): Promise<void> {
    const text = prompt_input.value;
    if (!text.trim()) {
      clear_turn_draft();
      return;
    }
    const session = get_session();
    if (session) await session.persist_if_needed();
    save_turn_draft(text);
  }

  async function handle_send(): Promise<void> {
    const api_key = read_stored_api_key();
    if (!api_key) {
      status_line.textContent = text.prompt_box.no_api_key;
      return;
    }
    const session = get_session();
    if (!session) {
      status_line.textContent = text.prompt_box.choose_question_first;
      return;
    }
    const user_prompt = prompt_input.value.trim();
    if (!user_prompt) {
      status_line.textContent = text.prompt_box.type_something_first;
      return;
    }

    send_button.disabled = true;
    status_line.textContent = "";

    await session.persist_if_needed();
    const intent = session.get_intent();
    const topic_id = session.get_topic_id();
    const pending_turn = build_pending_turn_record({ intent_id: intent.intent_id, user_prompt });
    await append_turn_to_topic(topic_id, pending_turn);
    prompt_input.value = "";
    clear_turn_draft();

    on_turn_sent();

    if (!execute_request_on_send) {
      send_button.disabled = false;
      return;
    }

    try {
      const result = await execute_pending_turn(api_key, pending_turn, intent, topic_id);
      if (!result.success) {
        on_reply_failed?.(result.error_detail ?? "");
        return;
      }
      await on_reply_ready?.();
    } catch (caught_error) {
      on_reply_failed?.(caught_error instanceof Error ? caught_error.message : String(caught_error));
    } finally {
      send_button.disabled = false;
    }
  }

  function set_send_enabled(enabled: boolean): void {
    send_button.disabled = !enabled;
  }

  function focus_input(): void {
    prompt_input.focus();
  }

  function show_first_words_invitation(show: boolean): void {
    prompt_input.placeholder = show ? text.prompt_box.first_words_placeholder : "";
  }

  return { container, set_send_enabled, focus_input, show_first_words_invitation };
}

function build_prose_layers(selected_intent: Available_intent): Otis_prose_layers {
  return {
    character: otis_character_layer,
    intent: selected_intent.intent_layer,
    notebook_stance: otis_notebook_stance_layer,
    active_activity: null,
  };
}

function build_conversation(
  prior_turns: Stored_turn[],
  new_user_prompt: string,
): Anthropic.MessageParam[] {
  const conversation: Anthropic.MessageParam[] = [];
  for (const turn of prior_turns) {
    if (turn.otis_reply) {
      conversation.push({ role: "user", content: turn.user_prompt });
      conversation.push({ role: "assistant", content: turn.otis_reply });
    }
  }
  conversation.push({ role: "user", content: new_user_prompt });
  return conversation;
}
