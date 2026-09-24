import "../styles/prompt_box.css";
import chevron_down_icon from "../../assets/icons/chevron_down.svg?raw";
import chevron_up_icon from "../../assets/icons/chevron_up.svg?raw";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { start_conversation_turn } from "../otis/conversation_turn";
import { read_stored_api_key } from "../storage/technical_config_storage";
import { read_unsent_prompt, save_unsent_prompt } from "../storage/unsent_prompt_store";
import { read_current_user, update_current_user } from "../storage/user_store";
import { send_button_disabled } from "../ui/send_button_state";
import type { Conversation_session } from "./conversation_session";

const autosave_idle_milliseconds = 1000;

export interface Prompt_box_config {
  get_session: () => Conversation_session | null;
  on_turn_started: () => void;
}

export interface Prompt_box {
  container: HTMLElement;
  focus_input: () => void;
  focus_input_without_scrolling: () => void;
  show_first_words_invitation: (show: boolean) => void;
  clear_input: () => void;
}

// Each prompt box keeps at most one pending save, under its own conversation, so two boxes within the same second never overwrite one another's entry.
const pending_unsent_prompt_saves = new Map<string, () => void>();

let pagehide_listener_installed = false;

// Installed once, on the first prompt box the app creates, and never again: every later prompt box shares this one listener instead of adding its own.
function ensure_pagehide_listener(): void {
  if (pagehide_listener_installed) return;
  pagehide_listener_installed = true;
  window.addEventListener("pagehide", () => {
    for (const save of pending_unsent_prompt_saves.values()) save();
    pending_unsent_prompt_saves.clear();
  });
}

export function create_prompt_box(config: Prompt_box_config): Prompt_box {
  const { get_session, on_turn_started } = config;

  ensure_pagehide_listener();

  const text = current_UI_strings();

  // Captured once: a debounced save or the pagehide flush can run after the person has navigated elsewhere, so it must not depend on whichever user is current at that moment. Both pages that compose a prompt box already require a current user before they create one, so a null here means the person has no unsent prompt to restore or save.
  const user_id = read_current_user()?.user_id ?? null;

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
  send_button.dataset.sendShortcut = "";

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

  let send_running = false;

  function apply_send_button_state(): void {
    send_button.disabled = send_button_disabled(prompt_input.value, send_running);
  }

  // A session exists at construction only on the Conversation page; the start page always opens empty.
  const initial_session = get_session();
  if (initial_session && user_id) {
    const saved_prompt = read_unsent_prompt(user_id, initial_session.get_conversation_id());
    if (saved_prompt) prompt_input.value = saved_prompt;
  }
  apply_send_button_state();

  let autosave_timer: ReturnType<typeof setTimeout> | null = null;
  let has_started_persisting = false;

  prompt_input.addEventListener("input", () => {
    apply_send_button_state();
    const session = get_session();
    if (!session || !user_id) return;
    if (!has_started_persisting && prompt_input.value.trim() !== "") {
      has_started_persisting = true;
      void session.persist_if_needed();
    }
    const conversation_id = session.get_conversation_id();
    const save = (): void => save_unsent_prompt(user_id, conversation_id, prompt_input.value);
    pending_unsent_prompt_saves.set(conversation_id, save);
    if (autosave_timer !== null) clearTimeout(autosave_timer);
    // Not cancelled by navigation, so a save still pending when the person leaves lands under the conversation it captured here.
    autosave_timer = setTimeout(() => {
      save();
      if (pending_unsent_prompt_saves.get(conversation_id) === save) {
        pending_unsent_prompt_saves.delete(conversation_id);
      }
    }, autosave_idle_milliseconds);
  });

  send_button.addEventListener("click", () => {
    void handle_send();
  });

  container.append(prompt_input, actions_row, status_line);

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
    if (!user_id) return;
    const user_prompt = prompt_input.value.trim();

    send_running = true;
    apply_send_button_state();
    status_line.textContent = "";

    try {
      const conversation_id = session.get_conversation_id();
      if (autosave_timer !== null) {
        clearTimeout(autosave_timer);
        autosave_timer = null;
      }
      pending_unsent_prompt_saves.delete(conversation_id);
      save_unsent_prompt(user_id, conversation_id, prompt_input.value);

      await session.persist_if_needed();

      start_conversation_turn({
        api_key,
        user_id,
        conversation_id,
        intent: session.get_intent(),
        user_prompt,
      });
      on_turn_started();
    } finally {
      send_running = false;
      apply_send_button_state();
    }
  }

  function focus_input(): void {
    prompt_input.focus();
  }

  function focus_input_without_scrolling(): void {
    prompt_input.focus({ preventScroll: true });
  }

  function show_first_words_invitation(show: boolean): void {
    prompt_input.placeholder = show ? text.prompt_box.first_words_placeholder : "";
  }

  function clear_input(): void {
    prompt_input.value = "";
    apply_send_button_state();
  }

  return { container, focus_input, focus_input_without_scrolling, show_first_words_invitation, clear_input };
}
