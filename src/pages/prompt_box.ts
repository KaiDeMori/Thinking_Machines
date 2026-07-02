import type Anthropic from "@anthropic-ai/sdk";

import { otis_no_text_reply_notice, run_otis_tool_turn } from "../anthropic/anthropic_client_seam";
import { otis_testing_model_id } from "../anthropic/anthropic_models";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { apply_artificial_thinking_delay } from "../dev/artificial_thinking_delay";
import { assemble_otis_prompt, type Otis_prose_layers } from "../otis/otis_prompt_assembler";
import { build_user_context_for_current_user } from "../otis/otis_user_context";
import { create_notebook_dispatch, notebook_tools } from "../otis/notebook_tools";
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

// During development the user handles all model selection by hand and will jump freely between
// models — the fast model for cheap, quick iteration, sometimes a stronger one for a real
// conversation round. The shipped target is Otis on the primary frontier model, with the fast model
// reserved for the auxiliary "not Otis's voice" calls (see planning/model_providers.md); pinning the
// live turn to the testing model here is just the development default.
const otis_model = otis_testing_model_id;
// A tool-using turn must fit Otis's reply plus any whole-page notebook write it makes along the
// way, so this sits well above a plain chat reply's needs (raised from the skeleton's small default).
const otis_reply_max_tokens = 4096;
const autosave_idle_milliseconds = 1000;

export interface Prompt_box_config {
  get_session: () => Topic_session | null;
  // The page is told the turn was sent so it can show the waiting state (or hand off to another
  // page). When the prompt box runs the request itself, it then reports the reply ready so the
  // page can show the ambient cue and the "Show me" gate (never auto-revealing), or the failure
  // so it can offer recovery. See planning/thinking_time.md.
  on_turn_sent: () => void;
  on_reply_ready?: () => Promise<void>;
  on_reply_failed?: (detail: string) => void;
  // Whether the prompt box runs the model request after persisting the turn. Default true (the
  // conversation page shows the wait in place). The topic-start page sets this false: on send it
  // persists the turn and immediately navigates to the conversation page, which runs the now
  // awaiting turn — so the user leaves at once and the request still fires exactly once.
  execute_request_on_send?: boolean;
}

export interface Prompt_box {
  container: HTMLElement;
  set_send_enabled: (enabled: boolean) => void;
  focus_input: () => void;
  // The composer's ghost text invites the very first words of a Topic; once an exchange exists
  // the user knows where to write, so the page turns the invitation off (see the contract note
  // on first_words_placeholder).
  show_first_words_invitation: (show: boolean) => void;
}

// Calls Otis for an already-persisted pending turn and, on success, stores the reply and
// leaves the turn ready to reveal — never shown until the user asks. Used by the prompt box
// after persisting a new turn, and by the conversation page when retrying a turn that was
// interrupted before a reply arrived.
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

  const request = assemble_otis_prompt({
    prose_layers: build_prose_layers(selected_intent),
    user_context: await build_user_context_for_current_user(),
    conversation: build_conversation(prior_complete_turns, pending_turn.user_prompt),
    model: otis_model,
    max_tokens: otis_reply_max_tokens,
    tools: notebook_tools,
  });

  const outcome = await run_otis_tool_turn(
    api_key,
    request,
    create_notebook_dispatch(current_user.user_id),
  );
  if (outcome.status !== "reply_ready") {
    return { success: false, error_detail: outcome.detail };
  }

  // DEV-only: hold the thinking phase open so the wait and the visuals can be experienced even on
  // the fast Haiku model. Never delays a production build (see the helper).
  await apply_artificial_thinking_delay(otis_model);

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
  // The composer is multi-line, so Ctrl/Cmd+Enter sends and a plain Enter inserts a new line.
  // The app-wide handler in input_shortcuts.ts reads this marker (see that module).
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

    // The turn is persisted, so the user is free to leave: the request runs in the background
    // and the reply waits behind the page's "Show me" gate. We never auto-reveal it.
    on_turn_sent();

    // The turn is persisted as awaiting_reply, so the page may hand off here: the topic-start page
    // navigates to the conversation page, which runs the awaiting turn. Running it here too would
    // duplicate the request.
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

  // Gates only the Send button: the textarea stays editable from the start so the user can
  // begin composing before choosing a question. Sending is what requires a chosen intent
  // (handle_send guards this), and autosave only persists once a session exists.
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

// The whole conversation is replayed each turn (see planning/data_and_storage.md — 1BFC).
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
