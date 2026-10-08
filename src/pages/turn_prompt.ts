import "../styles/turn_prompt.css";
import chevron_down_icon from "../../assets/icons/chevron_down.svg?raw";
import chevron_up_icon from "../../assets/icons/chevron_up.svg?raw";

export interface Turn_prompt {
  element: HTMLElement;
  show_prompt: (prompt: string, document_titles?: string[]) => void;
}

export function create_turn_prompt(): Turn_prompt {
  const element = document.createElement("div");
  element.className = "turn-prompt";

  const main = document.createElement("div");
  main.className = "turn-prompt-main";

  const documents_list = document.createElement("ul");
  documents_list.className = "turn-prompt-documents";

  const prompt_text_element = document.createElement("p");
  prompt_text_element.className = "turn-prompt-text";

  const expand_toggle_button = document.createElement("button");
  expand_toggle_button.type = "button";
  expand_toggle_button.className = "turn-prompt-toggle";

  main.append(documents_list, prompt_text_element);
  element.append(main, expand_toggle_button);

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

  // Every page starts collapsed, so an expanded prompt never carries over to the next page. The documents' names stand above the prompt they were sent with, as text, never as markup.
  function show_prompt(prompt: string, document_titles: string[] = []): void {
    prompt_text_element.textContent = prompt;
    documents_list.replaceChildren(
      ...document_titles.map((title) => {
        const item = document.createElement("li");
        item.textContent = title;
        return item;
      }),
    );
    documents_list.hidden = document_titles.length === 0;
    element.hidden = prompt === "" && document_titles.length === 0;
    expanded = false;
    apply_expanded();
  }

  apply_expanded();

  return { element, show_prompt };
}
