import type { Active_thinking_visual, Thinking_visual_context } from "../thinking_visual";

// Away: the plainest visual — the theme background and a short, gentle invitation to leave entirely
// (make a tea, stand up, go outside; the answer keeps however long you're gone). Full disengagement,
// the counterpart to the deferred reveal's promise that nothing is lost by stepping away (see
// planning/thinking_time.md). It owns the away invitation that the waiting screen no longer shows on
// its own. The line is fetched in the run phase: static today, personalized via the quick Haiku call
// once the notebook and user_situation data lands. Decorative, so hidden from assistive technology;
// CSS-driven, with a guard so a late fetch never writes into a torn-down scene.
export function create_away(context: Thinking_visual_context): Active_thinking_visual {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--away";
  element.setAttribute("aria-hidden", "true");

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
