import type { Navigate } from "../app_router";
import { active_locale_id, current_UI_strings } from "../localisation/current_UI_strings";
import { write_language } from "../storage/preference_store";
import { build_language_control } from "./language_control";

// The Configuration hub's page of the interface language: the heading, then the language control with the button of the interface language marked, and nothing else. A choice writes the language preference and navigates to this page again, so the router applies the document language and renders the page and its fixed actions in the chosen language, and the person stays on the page.
export function render_language_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.language.page_heading;

  mount_point.append(
    page_heading,
    ...build_language_control((language) => {
      write_language(language);
      navigate({ name: "language" });
    }, active_locale_id()),
  );
}
