import "../styles/fixed_actions.css";
import configuration_icon from "../../assets/icons/configuration.svg?raw";
import library_icon from "../../assets/icons/library.svg?raw";

import type { Navigate, Route } from "../app_router";
import { current_UI_strings, type UI_strings } from "../localisation/current_UI_strings";
import { clear_active_conversation_id } from "../storage/active_conversation_id_store";
import { read_onboarding_completion_flag } from "../storage/onboarding_completion_flag_store";
import { read_wide_column } from "../storage/preference_store";
import { column_width_applies_to, toggle_wide_column } from "./column_width";

export type Fixed_action_position = "top_left" | "top_right" | "bottom_left" | "bottom_centre" | "bottom_right";

const positions: readonly Fixed_action_position[] = [
  "top_left",
  "top_right",
  "bottom_left",
  "bottom_centre",
  "bottom_right",
];

interface Fixed_action {
  label: string;
  act: () => void;
  // Bundled SVG markup; the button shows it, and the label moves into the tooltip and a hidden span, so the word stays readable and findable.
  icon?: string;
}

let slots: Map<Fixed_action_position, HTMLElement> | null = null;

/**
 * Fixed actions are the app's own verbs, each in one fixed viewport position on every page it applies to; inline controls live in the page flow instead.
 * The router remounts the layer on every navigation, so a page's own actions never outlive the page.
 */
export function mount_route_fixed_actions(route: Route, navigate: Navigate): void {
  const text = current_UI_strings();
  for (const slot of ensure_slots().values()) slot.replaceChildren();
  const home = home_action_for(route, navigate, text);
  if (home) fixed_action_slot("top_left").append(build_action_button(home));
  const configuration = configuration_action_for(route, navigate, text);
  if (configuration) fixed_action_slot("top_right").append(build_action_button(configuration));
  const column_width = column_width_action_for(route, text);
  if (column_width) fixed_action_slot("bottom_left").append(column_width);
}

export function fixed_action_slot(position: Fixed_action_position): HTMLElement {
  return ensure_slots().get(position)!;
}

/** The forward step: the one action that moves the current page on. */
export function place_forward_step(label: string, on_activate: () => void): HTMLButtonElement {
  const button = build_action_button({ label, act: on_activate });
  button.classList.add("fixed-action-forward-step");
  fixed_action_slot("bottom_right").replaceChildren(button);
  return button;
}

function ensure_slots(): Map<Fixed_action_position, HTMLElement> {
  if (slots) return slots;
  const layer = document.createElement("div");
  layer.className = "fixed-actions";
  slots = new Map();
  for (const position of positions) {
    const slot = document.createElement("div");
    slot.className = `fixed-actions-slot fixed-actions-${position.replace("_", "-")}`;
    slots.set(position, slot);
    layer.append(slot);
  }
  document.body.append(layer);
  return slots;
}

function build_action_button(action: Fixed_action): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  if (action.icon === undefined) button.textContent = action.label;
  else fill_glyph_button(button, action.icon, action.label);
  button.addEventListener("click", action.act);
  return button;
}

/**
 * A glyph button: the bundled SVG as the picture, the word as the tooltip and in a hidden span, so
 * the button still reads as its word to anything that reads text. Bundled icon markup, not model
 * output, so it needs no sanitising. Filling again replaces the picture, for a glyph with states.
 */
export function fill_glyph_button(button: HTMLButtonElement, icon: string, label: string): void {
  button.classList.add("fixed-action-glyph");
  button.title = label;
  const picture = document.createElement("span");
  picture.className = "fixed-action-glyph-picture";
  picture.innerHTML = icon;
  const word = document.createElement("span");
  word.className = "visually-hidden";
  word.textContent = label;
  button.replaceChildren(picture, word);
}

function home_action_for(route: Route, navigate: Navigate, text: UI_strings): Fixed_action | null {
  const library: Fixed_action = { label: text.common.home, icon: library_icon, act: () => navigate({ name: "home" }) };
  switch (route.name) {
    case "config_hub":
    case "appearance":
    case "language":
    case "reread_intro":
    case "backup_restore":
    case "what_otis_keeps":
    case "usage":
      return library;
    // A person inside onboarding reaches Home only through the meeting's forward step, also while no API key is stored.
    case "technical_config":
      return read_onboarding_completion_flag() ? library : null;
    case "conversation_start":
    case "conversation":
      return {
        ...library,
        act: () => {
          clear_active_conversation_id();
          navigate({ name: "home" });
        },
      };
    default:
      return null;
  }
}

// The label names the width the click leads to, so the button reads as a verb like the other fixed actions. Both labels are rendered, the inactive one invisible, so the button keeps the width of its wider label when it flips.
function column_width_action_for(route: Route, text: UI_strings): HTMLButtonElement | null {
  if (!column_width_applies_to(route)) return null;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "fixed-action-toggle";
  const wide_label = build_toggle_label(text.common.wide_column);
  const narrow_label = build_toggle_label(text.common.narrow_column);
  button.append(wide_label, narrow_label);
  const reflect = (wide: boolean) => {
    wide_label.classList.toggle("is-inactive", wide);
    narrow_label.classList.toggle("is-inactive", !wide);
  };
  reflect(read_wide_column());
  button.addEventListener("click", () => reflect(toggle_wide_column(route)));
  return button;
}

function build_toggle_label(label: string): HTMLSpanElement {
  const span = document.createElement("span");
  span.className = "fixed-action-toggle-label";
  span.textContent = label;
  return span;
}

function configuration_action_for(route: Route, navigate: Navigate, text: UI_strings): Fixed_action | null {
  const configuration: Fixed_action = {
    label: text.home.configuration,
    icon: configuration_icon,
    act: () => navigate({ name: "config_hub" }),
  };
  switch (route.name) {
    case "home":
    case "appearance":
    case "language":
    case "reread_intro":
    case "backup_restore":
    case "what_otis_keeps":
    case "usage":
      return configuration;
    case "technical_config":
      return read_onboarding_completion_flag() ? configuration : null;
    // Leaving the conversation for the hub forgets it as Home does, so a reload after the way back to Home lands on Home and not in the conversation.
    case "conversation":
      return {
        ...configuration,
        act: () => {
          clear_active_conversation_id();
          navigate({ name: "config_hub" });
        },
      };
    default:
      return null;
  }
}
