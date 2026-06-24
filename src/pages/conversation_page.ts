import MarkdownIt from "markdown-it";
import DOMPurify from "dompurify";

import type { Navigate } from "../app_router";
import { find_intent_by_id } from "../soki/soki_prose_layers";
import { read_stored_api_key } from "../storage/technical_config_storage";
import {
  clear_active_topic_pointer,
  clear_turn_draft,
  read_active_topic,
  type Stored_turn,
} from "../storage/topic_store";
import { create_prompt_box, execute_pending_turn } from "./prompt_box";
import { resume_topic_session } from "./topic_session";

const markdown_renderer = new MarkdownIt({ typographer: true, linkify: true });

// The single-turn dialog view: it shows only the latest Soki reply (the user's prompt is not
// echoed), with flip navigation through past replies. Model output is untrusted, so rendered
// markdown is sanitized before it touches the DOM. Back to Home is the only exit (see
// planning/application_flow.md).
export function render_conversation_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();
  void initialize_conversation_page(mount_point, navigate);
}

async function initialize_conversation_page(mount_point: HTMLElement, navigate: Navigate): Promise<void> {
  const active_topic = await read_active_topic();
  if (!active_topic) {
    navigate({ name: "home" });
    return;
  }

  const intent = find_intent_by_id(active_topic.intent_id);
  if (!intent) {
    render_unrecoverable(mount_point, navigate, "The saved intent is no longer recognised.");
    return;
  }

  const session = resume_topic_session(active_topic, intent);

  const page_heading = document.createElement("h1");
  page_heading.textContent = "Soki";

  const back_to_home_button = document.createElement("button");
  back_to_home_button.type = "button";
  back_to_home_button.textContent = "Back to Home";
  back_to_home_button.addEventListener("click", () => {
    clear_active_topic_pointer();
    clear_turn_draft();
    navigate({ name: "home" });
  });

  const reply_container = document.createElement("div");

  const flip_controls = document.createElement("div");
  const flip_back_button = document.createElement("button");
  flip_back_button.type = "button";
  flip_back_button.textContent = "←";
  const position_label = document.createElement("span");
  const flip_forward_button = document.createElement("button");
  flip_forward_button.type = "button";
  flip_forward_button.textContent = "→";
  flip_controls.append(flip_back_button, position_label, flip_forward_button);

  const status_line = document.createElement("p");
  status_line.setAttribute("role", "status");

  const prompt_box = create_prompt_box({
    get_session: () => session,
    on_turn_completed: async () => {
      await reload_to_latest();
    },
  });

  let complete_turns = complete_turns_of(active_topic.turns);
  let viewing_index = complete_turns.length - 1;

  flip_back_button.addEventListener("click", () => {
    if (viewing_index > 0) {
      viewing_index -= 1;
      render_current_view();
    }
  });
  flip_forward_button.addEventListener("click", () => {
    if (viewing_index < complete_turns.length - 1) {
      viewing_index += 1;
      render_current_view();
    }
  });

  function render_current_view(): void {
    const has_replies = complete_turns.length > 0;
    const viewing_latest = viewing_index >= complete_turns.length - 1;

    flip_controls.hidden = !has_replies;
    position_label.textContent = has_replies ? ` ${viewing_index + 1} / ${complete_turns.length} ` : "";
    flip_back_button.disabled = viewing_index <= 0;
    flip_forward_button.disabled = viewing_latest;

    // The prompt box continues the conversation, so it belongs only to the latest reply.
    prompt_box.container.hidden = !viewing_latest;

    const reply = has_replies ? (complete_turns[viewing_index]?.soki_reply ?? "") : "";
    reply_container.innerHTML = DOMPurify.sanitize(markdown_renderer.render(reply));
  }

  async function reload_to_latest(): Promise<void> {
    const refreshed = await read_active_topic();
    complete_turns = complete_turns_of(refreshed?.turns ?? []);
    viewing_index = complete_turns.length - 1;
    render_current_view();
  }

  mount_point.append(
    page_heading,
    back_to_home_button,
    flip_controls,
    reply_container,
    status_line,
    prompt_box.container,
  );

  render_current_view();
  await resume_pending_turn_if_any(active_topic.topic_id, status_line, prompt_box.set_send_enabled, reload_to_latest);
}

// A turn left awaiting a reply means the network dropped after the prompt was persisted but
// before Soki answered; on open we retry it once so the words are never lost.
async function resume_pending_turn_if_any(
  topic_id: string,
  status_line: HTMLParagraphElement,
  set_prompt_enabled: (enabled: boolean) => void,
  reload_to_latest: () => Promise<void>,
): Promise<void> {
  const active_topic = await read_active_topic();
  const pending_turn = active_topic?.turns.find((turn) => turn.turn_status === "awaiting_reply") ?? null;
  if (!pending_turn) return;

  const api_key = read_stored_api_key();
  if (!api_key) {
    status_line.textContent = "No API key — open Configuration first.";
    return;
  }
  const intent = find_intent_by_id(pending_turn.intent_id);
  if (!intent) {
    status_line.textContent = "Could not resume — the saved intent is no longer recognised.";
    return;
  }

  set_prompt_enabled(false);
  status_line.textContent = "Resuming…";
  try {
    const result = await execute_pending_turn(api_key, pending_turn, intent, topic_id);
    status_line.textContent = result.success ? "Saved on this device." : `Could not resume. ${result.error_detail ?? ""}`;
    if (result.success) await reload_to_latest();
  } catch (caught_error) {
    status_line.textContent =
      "Resume failed. " + (caught_error instanceof Error ? caught_error.message : String(caught_error));
  } finally {
    set_prompt_enabled(true);
  }
}

function complete_turns_of(turns: Stored_turn[]): Stored_turn[] {
  return turns.filter((turn) => turn.turn_status === "complete");
}

function render_unrecoverable(mount_point: HTMLElement, navigate: Navigate, message: string): void {
  const status_line = document.createElement("p");
  status_line.textContent = message;
  const back_to_home_button = document.createElement("button");
  back_to_home_button.type = "button";
  back_to_home_button.textContent = "Back to Home";
  back_to_home_button.addEventListener("click", () => {
    clear_active_topic_pointer();
    clear_turn_draft();
    navigate({ name: "home" });
  });
  mount_point.append(status_line, back_to_home_button);
}
