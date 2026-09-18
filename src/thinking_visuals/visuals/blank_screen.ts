import "../../styles/blank_screen.css";

import { current_UI_strings } from "../../localisation/current_UI_strings";
import { read_effective_current_user, update_effective_current_user } from "../../storage/user_store";
import type { Active_thinking_visual } from "../thinking_visual";

export const blank_screen_world_id = "blank_screen";

const default_blank_screen_color = "#000000";

// Pace: how slowly the veil closes over the page and lifts again. Module constants, never user settings.
const veil_fade_in_milliseconds = 6_000;
const veil_fade_out_milliseconds = 6_000;

export function read_blank_screen_color(): string {
  return read_effective_current_user()?.blank_screen_color ?? default_blank_screen_color;
}

export function write_blank_screen_color(color: string): void {
  update_effective_current_user({ blank_screen_color: color });
}

/** The shelf button's image: a plain swatch of the colour, painted as an inline SVG so it needs no asset and always shows the current choice. */
export function blank_screen_swatch_image_url(color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="${color}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/**
 * The base visual: a veil in the person's colour fades in over the page and, once the reply has landed, fades out again.
 * The page itself is the rest state, so nothing else is drawn.
 */
export function create_blank_screen(): Active_thinking_visual {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--blank-screen";

  const veil = document.createElement("div");
  veil.className = "blank-screen-veil";
  veil.style.backgroundColor = read_blank_screen_color();
  veil.style.transitionDuration = `${veil_fade_in_milliseconds}ms`;

  // The control lives inside the veil, so it appears and fades with it: it has no purpose once the veil has lifted.
  veil.append(build_color_control(veil));
  element.append(veil);

  return {
    element,
    start() {
      // Reading layout first commits the transparent start state, so the veil fades in instead of appearing at once.
      void veil.getBoundingClientRect();
      element.dataset.phase = "veiled";
    },
    finish() {
      veil.style.transitionDuration = `${veil_fade_out_milliseconds}ms`;
      element.dataset.phase = "lifted";
    },
    dispose() {
      element.remove();
    },
  };
}

function build_color_control(veil: HTMLElement): HTMLElement {
  const control = document.createElement("label");
  control.className = "blank-screen-color-control";
  control.title = current_UI_strings().thinking_visuals.blank_screen_color;

  const input = document.createElement("input");
  input.type = "color";
  input.value = read_blank_screen_color();
  input.addEventListener("input", () => {
    veil.style.backgroundColor = input.value;
  });
  input.addEventListener("change", () => {
    write_blank_screen_color(input.value);
  });

  control.append(input);
  return control;
}
