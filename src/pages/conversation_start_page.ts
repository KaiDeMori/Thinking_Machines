import type { Navigate } from "../app_router";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { available_intents, type Available_intent } from "../otis/otis_prose_layers";
import { dynamic_intents } from "../otis/dynamic_intents";
import { read_current_user } from "../storage/user_store";
import { create_prompt_box } from "./prompt_box";
import { begin_new_conversation_session, type Conversation_session } from "./conversation_session";

export function render_conversation_start_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const current_user = read_current_user();
  if (!current_user) {
    navigate({ name: "home" });
    return;
  }

  const current_user_id = current_user.user_id;
  let session: Conversation_session | null = null;
  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.conversation_start.page_heading;

  const intent_buttons_container = document.createElement("div");

  const prompt_box = create_prompt_box({
    get_session: () => session,
    execute_request_on_send: false,
    on_turn_sent: () => navigate({ name: "conversation" }),
  });
  prompt_box.container.hidden = true;

  function build_intent_button(intent: Available_intent): HTMLButtonElement {
    const intent_button = document.createElement("button");
    intent_button.type = "button";
    intent_button.textContent = text.conversation_start.intent_questions[intent.intent_id];
    intent_button.addEventListener("click", () => {
      if (!session) session = begin_new_conversation_session(current_user_id, intent);
      else void session.set_intent(intent);
      for (const other of intent_buttons_container.querySelectorAll<HTMLButtonElement>("button")) {
        other.classList.remove("selected");
      }
      intent_button.classList.add("selected");
      prompt_box.container.hidden = false;
      prompt_box.focus_input();
    });
    return intent_button;
  }

  for (const intent of available_intents) {
    intent_buttons_container.append(build_intent_button(intent));
  }
  for (const earned_intent of dynamic_intents) {
    if (earned_intent.should_appear()) intent_buttons_container.append(build_intent_button(earned_intent.intent));
  }

  mount_point.append(page_heading, intent_buttons_container, prompt_box.container);
}
