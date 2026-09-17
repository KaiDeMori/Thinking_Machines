import type { Navigate } from "../../app_router";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import { update_effective_current_user } from "../../storage/user_store";
import { preload_representation_scenes } from "../../visual_representation/visual_representation_scene_image";
import { build_visual_representation_choices } from "../visual_representation_choice";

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

  mount_point.append(
    page_heading,
    build_visual_representation_choices(text.appearance.visual_none_label, null, choose),
    footer_note,
  );
}
