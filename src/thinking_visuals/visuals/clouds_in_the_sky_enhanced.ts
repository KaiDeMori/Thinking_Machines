import type { Active_thinking_visual } from "../thinking_visual";

export function create_clouds_in_the_sky_enhanced(): Active_thinking_visual {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--clouds-in-the-sky-enhanced";

  return {
    element,
    start() {
      element.dataset.phase = "drifting";
    },
    run() {
    },
    finish() {
      element.dataset.phase = "cleared";
    },
    stop() {
      element.remove();
    },
  };
}
