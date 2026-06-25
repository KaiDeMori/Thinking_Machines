import type { Navigate } from "../../app_router";
import { update_current_user } from "../../storage/user_store";
import { theme_options } from "../appearance_options";
import { build_choice_button } from "./onboarding";

// All copy here is verbatim from planning/phrases_and_wording.md. Options are listed with the
// pre-selected one first. The chosen theme is applied by the router on the next navigation
// (see src/theme/theme_application.ts); it can be changed later on the Appearance page.
export function render_theme_step(mount_point: HTMLElement, navigate: Navigate): void {
  const opening_line = document.createElement("h1");
  opening_line.textContent = "Hello fellow being!";

  const sub_line = document.createElement("p");
  sub_line.textContent = "Before we begin: How do you want this page to look?";

  const footer_note = document.createElement("p");
  footer_note.textContent = "This can still be changed later.";

  const choose = (theme: string) => {
    update_current_user({ theme });
    navigate({ name: "onboarding", step: "visual_representation" });
  };

  mount_point.append(opening_line, sub_line);
  for (const theme of theme_options) {
    mount_point.append(build_choice_button(theme, () => choose(theme)));
  }
  mount_point.append(footer_note);
}
