import type { Navigate } from "../../app_router";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import { update_effective_current_user } from "../../storage/user_store";
import { theme_option_ids } from "../appearance_options";
import { build_choice_button } from "./onboarding";

// Options are listed with the pre-selected one first. The chosen theme is stored as its stable id on
// the in-progress user and applied by the router on the next navigation (see
// src/theme/theme_application.ts); it can be changed later on the Appearance page.
export function render_theme_step(mount_point: HTMLElement, navigate: Navigate): void {
  const text = current_UI_strings();

  const opening_line = document.createElement("h1");
  opening_line.textContent = text.onboarding.theme.page_heading;

  const sub_line = document.createElement("p");
  sub_line.textContent = text.onboarding.theme.sub_line;

  const footer_note = document.createElement("p");
  footer_note.textContent = text.onboarding.changeable_later;

  const choose = (theme: string) => {
    update_effective_current_user({ theme });
    navigate({ name: "onboarding", step: "name" });
  };

  mount_point.append(opening_line, sub_line);
  for (const theme_id of theme_option_ids) {
    mount_point.append(build_choice_button(text.appearance.theme_options[theme_id], () => choose(theme_id)));
  }
  mount_point.append(footer_note);
}
