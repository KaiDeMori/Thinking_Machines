import type Anthropic from "@anthropic-ai/sdk";

import { request_soki_reply } from "../anthropic/anthropic_client_seam";
import { soki_testing_model_id } from "../anthropic/anthropic_models";
import {
  assemble_soki_prompt,
  type Soki_prose_layers,
  type Soki_user_context,
} from "../soki/soki_prompt_assembler";
import { soki_character_layer, type Available_intent } from "../soki/soki_prose_layers";
import { read_stored_api_key } from "../storage/technical_config_storage";
import {
  append_turn_to_topic,
  build_pending_turn_record,
  clear_turn_draft,
  create_topic,
  read_active_topic,
  read_turn_draft,
  save_turn_draft,
  update_turn_in_topic,
  type Stored_turn,
} from "../storage/topic_store";

const soki_model = soki_testing_model_id;
const soki_reply_max_tokens = 1024;

const empty_user_context: Soki_user_context = {
  character_sheet: null,
  user_situation: null,
  language_hint: null,
};

export interface Prompt_box_config {
  get_selected_intent: () => Available_intent | null;
  on_turn_completed: () => Promise<void>;
}

export interface Prompt_box {
  container: HTMLElement;
  set_enabled: (enabled: boolean) => void;
}

// Calls Soki for an already-persisted pending turn and marks it complete on success.
// Used by the prompt box after persisting a new turn, and by the conversation page
// when retrying a turn that was interrupted before a reply arrived.
export async function execute_pending_turn(
  api_key: string,
  pending_turn: Stored_turn,
  selected_intent: Available_intent,
  topic_id: string,
): Promise<{ success: boolean; error_detail?: string }> {
  const active_topic = await read_active_topic();
  const prior_complete_turns = (active_topic?.turns ?? []).filter(
    (t) => t.turn_status !== "awaiting_reply" && t.turn_id !== pending_turn.turn_id,
  );

  const request = assemble_soki_prompt({
    prose_layers: build_prose_layers(selected_intent),
    user_context: empty_user_context,
    conversation: build_conversation(prior_complete_turns, pending_turn.user_prompt),
    model: soki_model,
    max_tokens: soki_reply_max_tokens,
    tools: [],
  });

  const outcome = await request_soki_reply(api_key, request);
  if (outcome.status !== "reply_ready") {
    return { success: false, error_detail: outcome.detail };
  }

  await update_turn_in_topic(topic_id, pending_turn.turn_id, outcome.reply_text);
  return { success: true };
}

export function create_prompt_box(config: Prompt_box_config): Prompt_box {
  const { get_selected_intent, on_turn_completed } = config;

  const container = document.createElement("div");

  const prompt_input = document.createElement("textarea");
  prompt_input.rows = 4;
  prompt_input.cols = 60;
  prompt_input.placeholder = "Your first words — nothing is suggested; you begin.";

  const send_button = document.createElement("button");
  send_button.type = "button";
  send_button.textContent = "Send to Soki";

  const status_line = document.createElement("p");
  status_line.setAttribute("role", "status");

  const saved_draft = read_turn_draft();
  if (saved_draft) prompt_input.value = saved_draft;

  let autosave_timer: ReturnType<typeof setTimeout> | null = null;

  prompt_input.addEventListener("input", () => {
    if (autosave_timer !== null) clearTimeout(autosave_timer);
    autosave_timer = setTimeout(() => {
      const text = prompt_input.value;
      if (text.trim()) save_turn_draft(text);
      else clear_turn_draft();
    }, 1000);
  });

  send_button.addEventListener("click", () => {
    void handle_send();
  });

  container.append(prompt_input, document.createElement("br"), send_button, status_line);

  async function handle_send(): Promise<void> {
    const api_key = read_stored_api_key();
    if (!api_key) {
      status_line.textContent = "No API key stored — open Configuration first.";
      return;
    }
    const selected_intent = get_selected_intent();
    if (!selected_intent) {
      status_line.textContent = "Choose a question first.";
      return;
    }
    const user_prompt = prompt_input.value.trim();
    if (!user_prompt) {
      status_line.textContent = "Type something to begin — you take the first step.";
      return;
    }

    send_button.disabled = true;
    prompt_input.disabled = true;
    status_line.textContent = "Soki is thinking…";

    const pending_turn = build_pending_turn_record({
      intent_id: selected_intent.intent_id,
      user_prompt,
    });
    let active_topic = await read_active_topic();
    if (!active_topic) active_topic = await create_topic(selected_intent.intent_id);
    await append_turn_to_topic(active_topic.topic_id, pending_turn);
    prompt_input.value = "";
    clear_turn_draft();

    try {
      const result = await execute_pending_turn(api_key, pending_turn, selected_intent, active_topic.topic_id);
      if (!result.success) {
        status_line.textContent = `Soki could not reply. ${result.error_detail ?? ""}`;
        return;
      }
      status_line.textContent = "Soki replied — saved on this device.";
      await on_turn_completed();
    } catch (caught_error) {
      status_line.textContent =
        "Something went wrong. " +
        (caught_error instanceof Error ? caught_error.message : String(caught_error));
    } finally {
      send_button.disabled = false;
      prompt_input.disabled = false;
    }
  }

  function set_enabled(enabled: boolean): void {
    prompt_input.disabled = !enabled;
    send_button.disabled = !enabled;
  }

  return { container, set_enabled };
}

function build_prose_layers(selected_intent: Available_intent): Soki_prose_layers {
  return {
    character: soki_character_layer,
    intent: selected_intent.intent_layer,
    active_activity: null,
  };
}

// The whole conversation is replayed each turn (see planning/data_and_storage.md — 1BFC).
function build_conversation(
  prior_turns: Stored_turn[],
  new_user_prompt: string,
): Anthropic.MessageParam[] {
  const conversation: Anthropic.MessageParam[] = [];
  for (const turn of prior_turns) {
    if (turn.soki_reply) {
      conversation.push({ role: "user", content: turn.user_prompt });
      conversation.push({ role: "assistant", content: turn.soki_reply });
    }
  }
  conversation.push({ role: "user", content: new_user_prompt });
  return conversation;
}
