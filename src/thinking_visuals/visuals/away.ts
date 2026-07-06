import "../../styles/away.css";
import type { Active_thinking_visual, Thinking_visual_context } from "../thinking_visual";

export function create_away(context: Thinking_visual_context): Active_thinking_visual {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--away";

  const invitation = document.createElement("p");
  invitation.className = "thinking-visual-away-invitation";
  element.append(invitation);

  let is_disposed = false;

  return {
    element,
    start() {
      element.dataset.phase = "resting";
      void context.request_away_hint().then((hint) => {
        if (is_disposed) return;
        invitation.textContent = hint;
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
