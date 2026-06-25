import type { Thinking_visual } from "./thinking_visual_modes";

const cloud_count = 4;

// A calm sky whose soft clouds drift while Otis thinks and come to rest — pausing and fading as
// the sky brightens — once the reply is ready. That settling is the ambient readiness cue: no
// ping, badge, or sound, just a state change the user notices by glancing back (see
// planning/thinking_time.md). The whole thing is CSS-driven, so the phase change only flips a data
// attribute the stylesheet transitions against and there is no animation loop kept alive through
// the wait. The visual is purely decorative, so it is hidden from assistive technology — the
// waiting status text carries the state for screen readers.
export function create_window_sky_visual(): Thinking_visual {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--window";
  element.dataset.phase = "thinking";
  element.setAttribute("aria-hidden", "true");

  for (let cloud_index = 0; cloud_index < cloud_count; cloud_index += 1) {
    const cloud = document.createElement("div");
    cloud.className = "thinking-visual-cloud";
    element.append(cloud);
  }

  return {
    element,
    set_phase(phase) {
      element.dataset.phase = phase;
    },
    stop() {
      element.remove();
    },
  };
}
