import "../../styles/soundscape.css";
import { render_markdown_to_safe_html } from "../../markdown/render_markdown";
import type { Active_thinking_visual, Thinking_visual_context } from "../thinking_visual";

export function create_soundscape(context: Thinking_visual_context): Active_thinking_visual {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--soundscape";

  const suggestion = document.createElement("div");
  suggestion.className = "thinking-visual-soundscape-suggestion";
  element.append(suggestion);

  let is_disposed = false;

  return {
    element,
    start() {
      element.dataset.phase = "resting";
      void context.request_soundscape().then((markdown) => {
        if (is_disposed) return;
        suggestion.innerHTML = render_markdown_to_safe_html(markdown);
      });
    },
    finish() {
      element.dataset.phase = "cleared";
    },
    dispose() {
      is_disposed = true;
      element.remove();
    },
  };
}
