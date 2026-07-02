import type { Active_thinking_visual, Thinking_visual_context } from "../thinking_visual";

export function create_away(context: Thinking_visual_context): Active_thinking_visual {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--away";

  const invitation = document.createElement("p");
  invitation.className = "thinking-visual-away-invitation";
  element.append(invitation);

  let is_stopped = false;

  return {
    element,
    start() {
      element.dataset.phase = "resting";
    },
    run() {
      void context.request_away_hint().then((hint) => {
        if (is_stopped) return;
        invitation.textContent = hint;
      });
    },
    finish() {
      element.dataset.phase = "cleared";
    },
    stop() {
      is_stopped = true;
      element.remove();
    },
  };
}
