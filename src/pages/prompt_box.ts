import type Anthropic from "@anthropic-ai/sdk";

import { request_soki_reply } from "../anthropic/anthropic_client_seam";
import { soki_testing_model_id } from "../anthropic/anthropic_models";
import { assemble_soki_prompt, type Soki_prose_layers } from "../soki/soki_prompt_assembler";
import { build_user_context_for_current_user } from "../soki/soki_user_context";
import { soki_character_layer, type Available_intent } from "../soki/soki_prose_layers";
import { read_stored_api_key } from "../storage/technical_config_storage";
import {
  append_turn_to_topic,
  build_pending_turn_record,
  clear_turn_draft,
  read_active_topic,
  read_turn_draft,
  save_turn_draft,
  update_turn_in_topic,
  type Stored_turn,
} from "../storage/topic_store";
import type { Topic_session } from "./topic_session";

const soki_model = soki_testing_model_id;
const soki_reply_max_tokens = 1024;
const autosave_idle_milliseconds = 1000;

export interface Prompt_box_config {
  get_session: () => Topic_session | null;
  on_turn_completed: () => Promise<void>;
}

export interface Prompt_box {
  container: HTMLElement;
  set_send_enabled: (enabled: boolean) => void;
  focus_input: () => void;
}

// Calls Soki for an already-persisted pending turn and marks it complete on success. Used by
// the prompt box after persisting a new turn, and by the conversation page when retrying a
// turn that was interrupted before a reply arrived.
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

  const request = assemble_soki_prompt({
    prose_layers: build_prose_layers(selected_intent),
    user_context: await build_user_context_for_current_user(),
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
  const { get_session, on_turn_completed } = config;

  const container = document.createElement("div");

  const prompt_input = document.createElement("textarea");
  prompt_input.rows = 4;
  prompt_input.cols = 60;
  prompt_input.placeholder = "Type your first words.";

  const send_button = document.createElement("button");
  send_button.type = "button";
  send_button.textContent = "Send";

  const status_line = document.createElement("p");
  status_line.setAttribute("role", "status");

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

  // Persists the Topic and the draft together once the user has typed something — the first
  // thing written to storage, so an accidental reload before Send loses nothing.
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
      status_line.textContent = "No API key stored — open Configuration first.";
      return;
    }
    const session = get_session();
    if (!session) {
      status_line.textContent = "Choose a question first.";
      return;
    }
    const user_prompt = prompt_input.value.trim();
    if (!user_prompt) {
      status_line.textContent = "Type something first.";
      return;
    }

    send_button.disabled = true;
    status_line.textContent = "Sending…";

    await session.persist_if_needed();
    const intent = session.get_intent();
    const topic_id = session.get_topic_id();
    const pending_turn = build_pending_turn_record({ intent_id: intent.intent_id, user_prompt });
    await append_turn_to_topic(topic_id, pending_turn);
    prompt_input.value = "";
    clear_turn_draft();

    try {
      const result = await execute_pending_turn(api_key, pending_turn, intent, topic_id);
      if (!result.success) {
        status_line.textContent = `Soki could not reply. ${result.error_detail ?? ""}`;
        return;
      }
      status_line.textContent = "Saved on this device.";
      await on_turn_completed();
    } catch (caught_error) {
      status_line.textContent =
        "Something went wrong. " +
        (caught_error instanceof Error ? caught_error.message : String(caught_error));
    } finally {
      send_button.disabled = false;
    }
  }

  // Gates only the Send button: the textarea stays editable from the start so the user can
  // begin composing before choosing a question. Sending is what requires a chosen intent
  // (handle_send guards this), and autosave only persists once a session exists.
  function set_send_enabled(enabled: boolean): void {
    send_button.disabled = !enabled;
  }

  function focus_input(): void {
    prompt_input.focus();
  }

  return { container, set_send_enabled, focus_input };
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
