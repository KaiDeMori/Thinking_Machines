import "../styles/app_header.css";

import type { Navigate, Route } from "../app_router";
import { current_UI_strings, type UI_strings } from "../localisation/current_UI_strings";
import { clear_active_topic_pointer, clear_turn_draft } from "../storage/session_state_store";
import { read_current_user } from "../storage/user_store";

interface Header_action {
  label: string;
  act: () => void;
}

const empty_slot_class = "app-header-slot-empty";

/**
 * The two navigation actions every page shares, in one fixed place each: the back action on the left, Configuration on the right.
 * A page without one of them keeps an invisible placeholder in that slot, so the other slot never moves.
 */
export function build_app_header(route: Route, navigate: Navigate): HTMLElement {
  const text = current_UI_strings();
  const header = document.createElement("header");
  header.className = "app-header";
  header.append(
    build_slot_button(back_action_for(route, navigate, text)),
    build_slot_button(configuration_action_for(route, navigate, text)),
  );
  return header;
}

function build_slot_button(action: Header_action | null): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  if (action === null) {
    button.classList.add(empty_slot_class);
    button.tabIndex = -1;
    return button;
  }
  button.textContent = action.label;
  button.addEventListener("click", action.act);
  return button;
}

function back_action_for(route: Route, navigate: Navigate, text: UI_strings): Header_action | null {
  switch (route.name) {
    case "config_hub":
      return { label: text.common.back_to_home, act: () => navigate({ name: "home" }) };
    case "topic_start":
    case "conversation":
      return {
        label: text.common.back_to_home,
        act: () => {
          clear_active_topic_pointer();
          clear_turn_draft();
          navigate({ name: "home" });
        },
      };
    case "users":
    case "appearance":
    case "reread_intro":
      return { label: text.common.back_to_configuration, act: () => navigate({ name: "config_hub" }) };
    case "technical_config":
      return read_current_user() === null
        ? null
        : { label: text.common.back_to_configuration, act: () => navigate({ name: "config_hub" }) };
    default:
      return null;
  }
}

function configuration_action_for(route: Route, navigate: Navigate, text: UI_strings): Header_action | null {
  if (route.name !== "home") return null;
  return { label: text.home.configuration, act: () => navigate({ name: "config_hub" }) };
}
