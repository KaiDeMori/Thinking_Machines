import type { Navigate } from "../app_router";
import { is_any_personal_data_stored } from "../backup/personal_data_check";
import { determine_initial_route } from "../initial_route";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { preload_then_enter } from "../preload/asset_preloading";
import { create_API_key_field } from "./API_key_field";

// The entry while no API key is stored, so the first page of a fresh browser: the heading, the API key field and its connection test, and nothing else. A test that passes stores the API key, runs the preload, and enters the question page of the first startup while no personal data is stored, and the initial route otherwise.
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

// The question page is for a browser that holds nothing of the person's: with personal data stored, a browser that lost only its API key enters at the initial route and never sees the question or the restore. The check answers before the preload starts, and the preload leads to the page the check chose.
async function enter_after_API_key_stored(navigate: Navigate, page_element: HTMLElement): Promise<void> {
  // A check that failed has not shown that no personal data is stored, so it counts as personal data stored. The check has logged the failure.
  const personal_data_stored = await is_any_personal_data_stored().catch(() => true);
  // A halt notice that replaced the page while the check ran stays on the screen: the page is detached from the document and does not move on.
  if (!page_element.isConnected) return;
  await preload_then_enter(navigate, personal_data_stored ? determine_initial_route() : { name: "first_startup_question" });
}
