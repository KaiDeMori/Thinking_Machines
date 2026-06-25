import type { Navigate } from "../app_router";
import { available_intents } from "../soki/soki_prose_layers";
import { clear_active_topic_pointer, clear_turn_draft } from "../storage/topic_store";
import { read_current_user } from "../storage/user_store";
import { create_prompt_box } from "./prompt_box";
import { begin_new_topic_session, type Topic_session } from "./topic_session";

// The one-shot questionnaire that opens a Topic: the four intent questions are a radio group
// with nothing selected, and the prompt box is hidden until one is clicked. Clicking creates
// the Topic in memory (intent set, nothing persisted), reveals the prompt box and focuses it;
// switching intent reuses the same in-memory Topic. The box stays revealed once shown.
// Persistence happens on autosave/Send, inside the prompt box (see planning/application_flow.md).
export function render_topic_start_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const current_user = read_current_user();
  if (!current_user) {
    navigate({ name: "home" });
    return;
  }

  let session: Topic_session | null = null;

  const page_heading = document.createElement("h1");
  page_heading.textContent = "Start a new Topic";

  const back_to_home_button = document.createElement("button");
  back_to_home_button.type = "button";
  back_to_home_button.textContent = "Back to Home";
  back_to_home_button.addEventListener("click", () => {
    clear_active_topic_pointer();
    clear_turn_draft();
    navigate({ name: "home" });
  });

  const intent_buttons_container = document.createElement("div");

  // The first turn is composed here; the conversation page owns the waiting and reveal
  // experience, so we move there once there is a reply to reveal (landing on the "Show me"
  // gate) or a failure to recover from. We do not navigate on send: the conversation page's
  // resume would then fire a duplicate request for the same in-flight turn.
  const prompt_box = create_prompt_box({
    get_session: () => session,
    on_turn_sent: () => {},
    on_reply_ready: async () => {
      navigate({ name: "conversation" });
    },
    on_reply_failed: () => {
      navigate({ name: "conversation" });
    },
  });
  prompt_box.container.hidden = true;

  for (const intent of available_intents) {
    const intent_button = document.createElement("button");
    intent_button.type = "button";
    intent_button.textContent = intent.question_label;
    intent_button.setAttribute("aria-pressed", "false");
    intent_button.addEventListener("click", () => {
      if (!session) session = begin_new_topic_session(current_user.user_id, intent);
      else void session.set_intent(intent);
      for (const other of intent_buttons_container.querySelectorAll<HTMLButtonElement>("button")) {
        other.setAttribute("aria-pressed", "false");
      }
      intent_button.setAttribute("aria-pressed", "true");
      prompt_box.container.hidden = false;
      prompt_box.focus_input();
    });
    intent_buttons_container.append(intent_button);
  }

  mount_point.append(
    page_heading,
    back_to_home_button,
    intent_buttons_container,
    prompt_box.container,
  );
}
