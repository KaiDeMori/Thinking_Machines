import { current_UI_strings } from "../localisation/current_UI_strings";

// The brief preload screen between the API key and onboarding, shown while the bundled fonts finish
// loading. It is reached only when those fonts are not already cached (see
// src/preload/asset_preloading.ts), so it is a momentary pause, not a routine gate — a still line,
// gently pulsing, that the preload replaces with the first onboarding step as soon as it is ready.
export function render_preload_page(mount_point: HTMLElement): void {
  mount_point.replaceChildren();

  const container = document.createElement("div");
  container.className = "preload-screen";

  const message_line = document.createElement("p");
  message_line.className = "preload-message";
  message_line.textContent = current_UI_strings().preload.message;

  container.append(message_line);
  mount_point.append(container);
}
