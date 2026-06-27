import type { Navigate } from "../../app_router";
import { update_current_user } from "../../storage/user_store";
import { build_choice_button } from "./onboarding";

// Language is a soft preference (a hint, not a restriction). The choice is stored as a stable
// locale id; the buttons show each language's own name (endonyms), which stay untranslated.
export function render_language_step(mount_point: HTMLElement, navigate: Navigate): void {
  const page_heading = document.createElement("h1");
  page_heading.textContent = "Language";

  const choose = (language: string) => {
    update_current_user({ language });
    navigate({ name: "onboarding", step: "theme" });
  };

  mount_point.append(
    page_heading,
    build_choice_button("English", () => choose("en")),
    build_choice_button("Deutsch", () => choose("de")),
  );
}
