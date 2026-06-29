import type { Navigate } from "../../app_router";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import { update_effective_current_user } from "../../storage/user_store";
import { preload_representation_scenes } from "../../visual_representation/visual_representation_scene_image";
import { visual_representation_label, visual_representation_option_ids } from "../appearance_options";
import { build_choice_button } from "./onboarding";

// The choice is stored as its stable id but not applied yet (the images are out of scope); it can
// be changed later on the Appearance page.
export function render_visual_representation_step(mount_point: HTMLElement, navigate: Navigate): void {
  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.onboarding.visual_representation.page_heading;

  const footer_note = document.createElement("p");
  footer_note.textContent = text.onboarding.changeable_later;

  const choose = (visual_representation: string) => {
    update_effective_current_user({ visual_representation });
    preload_representation_scenes(visual_representation);
    navigate({ name: "onboarding", step: "welcome" });
  };

  mount_point.append(page_heading);
  for (const option_id of visual_representation_option_ids) {
    const label = visual_representation_label(option_id, text.appearance.visual_none_label);
    mount_point.append(build_choice_button(label, () => choose(option_id)));
  }
  mount_point.append(footer_note);
}
