import { available_intents, type Available_intent } from "../soki/soki_prose_layers";
import { create_prompt_box } from "./prompt_box";

export function render_topic_start_page(
  mount_point: HTMLElement,
  navigate_to_config: () => void,
  navigate_to_conversation: () => void,
): void {
  mount_point.replaceChildren();

  let selected_intent: Available_intent | null = null;

  const page_heading = document.createElement("h1");
  page_heading.textContent = "Soki";

  const config_button = document.createElement("button");
  config_button.type = "button";
  config_button.textContent = "Configuration";
  config_button.addEventListener("click", navigate_to_config);

  const question_heading = document.createElement("h2");
  question_heading.textContent = "How do you want to begin?";

  const intent_buttons_container = document.createElement("div");

  const prompt_box = create_prompt_box({
    get_selected_intent: () => selected_intent,
    on_turn_completed: async () => {
      navigate_to_conversation();
    },
  });
  prompt_box.set_enabled(false);

  for (const intent of available_intents) {
    const intent_button = document.createElement("button");
    intent_button.type = "button";
    intent_button.textContent = intent.question_label;
    intent_button.setAttribute("aria-pressed", "false");
    intent_button.addEventListener("click", () => {
      selected_intent = intent;
      for (const btn of Array.from(
        intent_buttons_container.querySelectorAll<HTMLButtonElement>("button"),
      )) {
        btn.setAttribute("aria-pressed", "false");
      }
      intent_button.setAttribute("aria-pressed", "true");
      prompt_box.set_enabled(true);
    });
    intent_buttons_container.append(intent_button);
  }

  mount_point.append(
    page_heading,
    config_button,
    question_heading,
    intent_buttons_container,
    prompt_box.container,
  );
}
