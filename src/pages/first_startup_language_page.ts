import type { Navigate } from "../app_router";
import { write_first_startup_language } from "../storage/technical_config_storage";
import { build_language_control } from "./language_control";

// The first page of a fresh browser, before the API key page: the language control and nothing else, no heading and no fixed actions, since no language is chosen yet and each button reads in its own. A choice writes the per-install language and moves on to the API key page, which then shows in that language.
export function render_first_startup_language_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  mount_point.append(
    ...build_language_control((language) => {
      write_first_startup_language(language);
      navigate({ name: "API_key" });
    }),
  );
}
