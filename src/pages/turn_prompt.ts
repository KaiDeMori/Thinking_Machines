import "../styles/turn_prompt.css";
import chevron_down_icon from "../../assets/icons/chevron_down.svg?raw";
import chevron_up_icon from "../../assets/icons/chevron_up.svg?raw";

export interface Turn_prompt {
  element: HTMLElement;
  show_prompt: (prompt: string) => void;
}

export function create_turn_prompt(): Turn_prompt {
  const element = document.createElement("div");
  element.className = "turn-prompt";

  const prompt_text_element = document.createElement("p");
  prompt_text_element.className = "turn-prompt-text";

  const expand_toggle_button = document.createElement("button");
  expand_toggle_button.type = "button";
  expand_toggle_button.className = "turn-prompt-toggle";

  element.append(prompt_text_element, expand_toggle_button);

  let expanded = false;

  function apply_expanded(): void {
    element.classList.toggle("turn-prompt-expanded", expanded);
    // Bundled icon markup, not model output, so it needs no sanitising.
    expand_toggle_button.innerHTML = expanded ? chevron_up_icon : chevron_down_icon;
  }

  expand_toggle_button.addEventListener("click", () => {
    expanded = !expanded;
    apply_expanded();
  });

  // Every page starts collapsed, so an expanded prompt never carries over to the next page.
  function show_prompt(prompt: string): void {
    prompt_text_element.textContent = prompt;
    element.hidden = prompt === "";
    expanded = false;
    apply_expanded();
  }

  apply_expanded();

  return { element, show_prompt };
}
