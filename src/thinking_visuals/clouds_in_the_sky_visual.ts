import type { Active_thinking_visual } from "./thinking_visual_set";

const cloud_count = 5;

// Clouds in the sky: a calm sky that fades in on start and drifts while Otis thinks; when the
// reply arrives it clears — the clouds dissolve and the sky brightens. That clearing is the finish
// transition, an ambient cue perceptible even in peripheral vision, never a reveal of the response
// (see planning/thinking_time.md). The sky needs nothing fetched, so its run phase is empty — that
// phase exists for visuals that do (e.g. animated typography asking Haiku for words). It is
// entirely CSS-driven: the phases only flip a data attribute the stylesheet transitions against,
// so no animation loop is kept alive. The palette comes from the theme tokens, and all motion is
// dropped under prefers-reduced-motion. The scene is decorative, so it is hidden from assistive
// technology — the waiting status text carries the state for screen readers.
export function create_clouds_in_the_sky_visual(): Active_thinking_visual {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--clouds-in-the-sky";
  element.setAttribute("aria-hidden", "true");

  for (let cloud_index = 0; cloud_index < cloud_count; cloud_index += 1) {
    const cloud = document.createElement("div");
    cloud.className = "thinking-visual-cloud";
    element.append(cloud);
  }

  return {
    element,
    start() {
      element.dataset.phase = "drifting";
    },
    run() {
      // The sky simply drifts; it needs nothing fetched.
    },
    finish() {
      element.dataset.phase = "cleared";
    },
    stop() {
      element.remove();
    },
  };
}
