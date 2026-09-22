import "../styles/prompt_box.css";
import chevron_down_icon from "../../assets/icons/chevron_down.svg?raw";
import chevron_up_icon from "../../assets/icons/chevron_up.svg?raw";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { execute_pending_turn } from "../otis/conversation_turn";
import { read_stored_api_key } from "../storage/technical_config_storage";
import {
  clear_turn_draft,
  read_turn_draft,
  save_turn_draft,
} from "../storage/session_state_store";
import {
  append_turn_to_conversation,
  build_pending_turn_record,
  Conversation_absent_error,
} from "../storage/conversation_store";
import { read_current_user, update_current_user } from "../storage/user_store";
import type { Conversation_session } from "./conversation_session";

const autosave_idle_milliseconds = 1000;

export interface Prompt_box_config {
  get_session: () => Conversation_session | null;
  on_turn_sent: () => void;
  on_reply_ready?: () => Promise<void>;
  on_reply_resolved?: () => Promise<void>;
  on_reply_failed?: (detail: string) => void;
  execute_request_on_send?: boolean;
}

export interface Prompt_box {
  container: HTMLElement;
  set_send_enabled: (enabled: boolean) => void;
  focus_input: () => void;
  show_first_words_invitation: (show: boolean) => void;
}

export function create_prompt_box(config: Prompt_box_config): Prompt_box {
  const {
    get_session,
    on_turn_sent,
    on_reply_ready,
    on_reply_resolved,
    on_reply_failed,
    execute_request_on_send = true,
  } = config;

  const text = current_UI_strings();

  const container = document.createElement("div");
  container.className = "prompt-box";

  const prompt_input = document.createElement("textarea");
  prompt_input.rows = 4;
  prompt_input.cols = 60;
  prompt_input.placeholder = text.prompt_box.first_words_placeholder;

  const send_button = document.createElement("button");
  send_button.type = "button";
  send_button.textContent = text.prompt_box.send;
  send_button.dataset.submitShortcut = "";

  const size_toggle_button = document.createElement("button");
  size_toggle_button.type = "button";
  size_toggle_button.className = "prompt-box-size-toggle";

  const actions_row = document.createElement("div");
  actions_row.className = "prompt-box-actions";
  actions_row.append(send_button, size_toggle_button);

  const status_line = document.createElement("p");

  // Per user, so the box comes back the size the person left it, on both pages that compose it.
  let maximized = read_current_user()?.prompt_box_maximized ?? false;

  function apply_size(): void {
    container.classList.toggle("prompt-box-maximized", maximized);
    // Bundled icon markup, not model output, so it needs no sanitising.
    size_toggle_button.innerHTML = maximized ? chevron_up_icon : chevron_down_icon;
    size_toggle_button.title = maximized ? text.prompt_box.minimize : text.prompt_box.maximize;
  }

  function set_maximized(next_maximized: boolean): void {
    maximized = next_maximized;
    update_current_user({ prompt_box_maximized: next_maximized });
    apply_size();
    prompt_input.focus();
  }

  size_toggle_button.addEventListener("click", () => set_maximized(!maximized));
  prompt_input.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && maximized) {
      event.preventDefault();
      set_maximized(false);
    }
  });
  apply_size();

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

  container.append(prompt_input, actions_row, status_line);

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
    const conversation_id = session.get_conversation_id();
    const pending_turn = build_pending_turn_record({ intent_id: intent.intent_id, user_prompt });
    try {
      await append_turn_to_conversation(conversation_id, pending_turn);
    } catch (caught_error) {
      // The text and the draft are the person's only copy of what they typed, so a conversation that is gone from storage must not take them with it.
      if (!(caught_error instanceof Conversation_absent_error)) throw caught_error;
      status_line.textContent =
        "This conversation no longer exists in storage, so the turn was not sent and your text has been kept.";
      send_button.disabled = false;
      return;
    }
    prompt_input.value = "";
    clear_turn_draft();

    on_turn_sent();

    if (!execute_request_on_send) {
      send_button.disabled = false;
      return;
    }

    try {
      const result = await execute_pending_turn(api_key, pending_turn, intent, conversation_id);
      if (result.kind === "reply_ready") {
        await on_reply_ready?.();
      } else if (result.kind === "resolved_failure") {
        await on_reply_resolved?.();
      } else {
        on_reply_failed?.(result.detail);
      }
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
