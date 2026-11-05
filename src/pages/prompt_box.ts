import "../styles/prompt_box.css";
import chevron_down_icon from "../../assets/icons/chevron_down.svg?raw";
import chevron_up_icon from "../../assets/icons/chevron_up.svg?raw";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { start_conversation_turn } from "../otis/conversation_turn";
import { read_cache_TTL, read_stored_api_key, write_cache_selection } from "../storage/technical_config_storage";
import {
  read_cache_clock_face,
  read_prompt_box_maximized,
  write_prompt_box_maximized,
} from "../storage/preference_store";
import { read_unsent_prompt, save_unsent_prompt } from "../storage/unsent_prompt_store";
import { create_cache_clock } from "../ui/cache_clock";
import { create_keep_warm_switch } from "../ui/keep_warm_switch";
import { create_keep_warm_sign } from "../ui/keep_warm_sign";
import { create_cache_clock_face } from "../ui/cache_clock_faces";
import { create_model_control } from "../ui/model_control";
import { send_button_disabled } from "../ui/send_button_state";
import type { Conversation_session } from "./conversation_session";

const autosave_idle_milliseconds = 1000;

export interface Prompt_box_config {
  get_session: () => Conversation_session | null;
  on_turn_started: () => void;
}

export interface Prompt_box {
  /** Pages hide the box as a whole and leave its textarea enabled: re-enabling a disabled textarea can leave it non-editable in Chromium until a reflow. */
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
  size_toggle_button.className = "quiet-button prompt-box-size-toggle";

  // The cache switch, an expert element: the cache TTL the next send uses, as the technical
  // configuration holds it, one for the whole app. A click sets the other TTL, and switches caching
  // on should an older state have it off; the switch itself knows only the two TTLs.
  const cache_switch = document.createElement("button");
  cache_switch.type = "button";
  cache_switch.className = "expert quiet-button prompt-box-cache-switch";
  cache_switch.title = text.prompt_box.cache_switch_title;

  function apply_cache_switch_label(): void {
    cache_switch.textContent = read_cache_TTL() === "5m" ? text.prompt_box.cache_5m : text.prompt_box.cache_1h;
  }

  // The cache clock, an expert element behind the switch and a hairline: the control, then the
  // reading, as two things in the row. The switch sets the next send's TTL; the clock counts the
  // last send's, which the turn stores, so a flip moves nothing and a send restarts it.
  const cache_clock = create_cache_clock(
    () => get_session()?.get_conversation_id() ?? null,
    create_cache_clock_face(read_cache_clock_face(), text.prompt_box.cache_clock_title, text.prompt_box.cache_remaining),
  );

  cache_switch.addEventListener("click", () => {
    write_cache_selection(read_cache_TTL() === "5m" ? "1h" : "5m");
    apply_cache_switch_label();
  });
  apply_cache_switch_label();

  // The keep-warm switch, an expert element after the clock, switches the keep-warm of this conversation on and off, within its cap; the sign beside it shows while the keep-warm runs, and follows the switch at once.
  const keep_warm_sign = create_keep_warm_sign(
    () => get_session()?.get_conversation_id() ?? null,
    text.prompt_box.keep_warm_sign_title,
  );
  const keep_warm_switch = create_keep_warm_switch({
    get_conversation_id: () => get_session()?.get_conversation_id() ?? null,
    label: text.prompt_box.keep_warm_label,
    title: text.prompt_box.keep_warm_title,
    on_change: () => keep_warm_sign.reflect(),
  });

  // The model control, an expert element at the end of the row: a dropdown while the conversation has no turns, a label after. The clock, "auto" and the sign keep their room while hidden (`prompt_box.css`), so it never moves.
  const model_control = create_model_control({
    get_session,
    title: text.prompt_box.model_control_title,
  });

  const actions_row = document.createElement("div");
  actions_row.className = "prompt-box-actions";
  actions_row.append(
    send_button,
    cache_switch,
    cache_clock.element,
    keep_warm_switch.element,
    keep_warm_sign.element,
    model_control.element,
    size_toggle_button,
  );

  const status_line = document.createElement("p");

  // Stored, so the box comes back the size the person left it, on both pages that compose it.
  let maximized = read_prompt_box_maximized();

  function apply_size(): void {
    container.classList.toggle("prompt-box-maximized", maximized);
    // Bundled icon markup, not model output, so it needs no sanitising.
    size_toggle_button.innerHTML = maximized ? chevron_up_icon : chevron_down_icon;
    size_toggle_button.title = maximized ? text.prompt_box.minimize : text.prompt_box.maximize;
  }

  function set_maximized(next_maximized: boolean): void {
    maximized = next_maximized;
    write_prompt_box_maximized(next_maximized);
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
  if (initial_session) {
    const saved_prompt = read_unsent_prompt(initial_session.get_conversation_id());
    if (saved_prompt) prompt_input.value = saved_prompt;
  }
  apply_send_button_state();

  let autosave_timer: ReturnType<typeof setTimeout> | null = null;
  let has_started_persisting = false;

  prompt_input.addEventListener("input", () => {
    apply_send_button_state();
    const session = get_session();
    if (!session) return;
    if (!has_started_persisting && prompt_input.value.trim() !== "") {
      has_started_persisting = true;
      void session.persist_if_needed();
    }
    const conversation_id = session.get_conversation_id();
    const save = (): void => save_unsent_prompt(conversation_id, prompt_input.value);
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
      save_unsent_prompt(conversation_id, prompt_input.value);

      await session.persist_if_needed();

      start_conversation_turn({
        api_key,
        conversation_id,
        intent: session.get_intent(),
        user_prompt,
      });
      void cache_clock.refresh();
      keep_warm_switch.note_send();
      // The request is out with the conversation's model: from here on the control is a label.
      void model_control.reflect();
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
