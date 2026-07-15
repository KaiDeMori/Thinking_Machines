import type { Navigate } from "../app_router";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { available_intents, type Available_intent } from "../otis/otis_prose_layers";
import { dynamic_topics } from "../otis/dynamic_topics";
import { clear_active_topic_pointer, clear_turn_draft } from "../storage/session_state_store";
import { read_current_user } from "../storage/user_store";
import { create_prompt_box } from "./prompt_box";
import { begin_new_topic_session, type Topic_session } from "./topic_session";

export function render_topic_start_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const current_user = read_current_user();
  if (!current_user) {
    navigate({ name: "home" });
    return;
  }

  const current_user_id = current_user.user_id;
  let session: Topic_session | null = null;
  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.topic_start.page_heading;

  const back_to_home_button = document.createElement("button");
  back_to_home_button.type = "button";
  back_to_home_button.textContent = text.common.back_to_home;
  back_to_home_button.addEventListener("click", () => {
    clear_active_topic_pointer();
    clear_turn_draft();
    navigate({ name: "home" });
  });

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
    intent_button.textContent = text.topic_start.intent_questions[intent.intent_id];
    intent_button.addEventListener("click", () => {
      if (!session) session = begin_new_topic_session(current_user_id, intent);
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
  for (const topic of dynamic_topics) {
    if (topic.should_appear()) intent_buttons_container.append(build_intent_button(topic.intent));
  }

  mount_point.append(
    page_heading,
    back_to_home_button,
    intent_buttons_container,
    prompt_box.container,
  );
}
