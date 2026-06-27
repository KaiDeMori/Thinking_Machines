import type { Navigate } from "../../app_router";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import { update_current_user } from "../../storage/user_store";
import { visual_representation_options } from "../appearance_options";
import { build_choice_button } from "./onboarding";

// The choice is recorded but not applied yet (the images are out of scope); it can be changed later on the
// Appearance page.
export function render_visual_representation_step(mount_point: HTMLElement, navigate: Navigate): void {
  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.onboarding.visual_representation.page_heading;

  const footer_note = document.createElement("p");
  footer_note.textContent = text.onboarding.changeable_later;

  const choose = (visual_representation: string) => {
    update_current_user({ visual_representation });
    navigate({ name: "onboarding", step: "welcome" });
  };

  mount_point.append(page_heading);
  for (const option of visual_representation_options) {
    mount_point.append(build_choice_button(option, () => choose(option)));
  }
  mount_point.append(footer_note);
}
