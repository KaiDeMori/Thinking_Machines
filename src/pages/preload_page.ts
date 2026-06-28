import { current_UI_strings } from "../localisation/current_UI_strings";

// The brief, calm beat shown between the API key and onboarding while the bundled fonts finish
// downloading. It is reached only when those fonts are not already warm (see
// src/preload/app_warm_up.ts), so it is a momentary pause, not a routine gate — a still line, gently
// breathing, that the warm-up replaces with the first onboarding step as soon as it is ready.
export function render_preload_page(mount_point: HTMLElement): void {
  mount_point.replaceChildren();

  const beat = document.createElement("div");
  beat.className = "preload-beat";

  const settling_line = document.createElement("p");
  settling_line.className = "preload-settling-line";
  settling_line.textContent = current_UI_strings().preload.settling_in;

  beat.append(settling_line);
  mount_point.append(beat);
}
