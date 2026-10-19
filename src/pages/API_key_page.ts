import type { Navigate } from "../app_router";
import { determine_initial_route } from "../initial_route";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { preload_then_enter } from "../preload/asset_preloading";
import { create_API_key_field } from "./API_key_field";

// The entry while no API key is stored, so the first page of a fresh browser: the heading, the API key field and its connection test, and nothing else. A test that passes stores the API key, runs the preload, and enters at the initial route.
export function render_API_key_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const page_heading = document.createElement("h1");
  page_heading.textContent = current_UI_strings().API_key.page_heading;

  const { input: API_key_input, test_button, outcome_line } = create_API_key_field(() => {
    void preload_then_enter(navigate, determine_initial_route());
  });

  mount_point.append(page_heading, API_key_input, test_button, outcome_line);

  // Focused here rather than through the autofocus attribute, which reaches only the first autofocus element of a document load.
  API_key_input.focus();
}
