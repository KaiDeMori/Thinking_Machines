import type { Navigate } from "../app_router";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { available_intents, type Available_intent } from "../otis/otis_prose_layers";
import { earned_intents_to_show } from "../otis/dynamic_intents";
import { read_current_user } from "../storage/user_store";
import { create_prompt_box } from "./prompt_box";
import { begin_new_conversation_session, type Conversation_session } from "./conversation_session";

export function render_conversation_start_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();
  void render_conversation_start(mount_point, navigate);
}

// The earned intents are decided before anything is shown, so the buttons appear together rather than the earned ones a beat later.
async function render_conversation_start(mount_point: HTMLElement, navigate: Navigate): Promise<void> {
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
    // The turn is registered before this navigation runs, and persist_if_needed has already set the pointer, so the Conversation page finds both on mount.
    on_turn_started: () => navigate({ name: "conversation" }),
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

  const earned_intents = await earned_intents_to_show();
  for (const intent of [...available_intents, ...earned_intents]) {
    intent_buttons_container.append(build_intent_button(intent));
  }

  mount_point.append(page_heading, intent_buttons_container, prompt_box.container);
}
