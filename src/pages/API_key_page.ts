import type { Navigate } from "../app_router";
import { determine_initial_route } from "../initial_route";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { preload_then_enter } from "../preload/asset_preloading";
import { create_API_key_field } from "./API_key_field";

// The entry while no API key is stored and a per-install language is, so the second page of a fresh browser, after the language page: the heading, the API key field and its connection test, and nothing else. A test that passes stores the API key, runs the preload, and enters at the initial route, which is the question page of the first startup while no personal data is stored.
export function render_API_key_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const page_heading = document.createElement("h1");
  page_heading.textContent = current_UI_strings().API_key.page_heading;

  const { input: API_key_input, test_button, outcome_line } = create_API_key_field(() => {
    void enter_after_API_key_stored(navigate, page_heading);
  });

  mount_point.append(page_heading, API_key_input, test_button, outcome_line);

  // Focused here rather than through the autofocus attribute, which reaches only the first autofocus element of a document load.
  API_key_input.focus();
}

// The initial route decides where the page moves on, so a browser that lost only its API key goes on past the question page and never sees the question or the restore. The route is decided before the preload starts, and the preload leads to it.
async function enter_after_API_key_stored(navigate: Navigate, page_element: HTMLElement): Promise<void> {
  const initial_route = await determine_initial_route();
  // A halt notice that replaced the page while the route was decided stays on the screen: the page is detached from the document and does not move on.
  if (!page_element.isConnected) return;
  await preload_then_enter(navigate, initial_route);
}
