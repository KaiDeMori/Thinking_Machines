import { current_UI_strings } from "../localisation/current_UI_strings";
import {
  read_visual_representation,
  write_visual_representation,
} from "../storage/preference_store";
import { build_appearance_controls, build_appearance_layout } from "./appearance_controls";
import { build_visual_representation_choices } from "./visual_representation_choice";

export function render_appearance_page(mount_point: HTMLElement): void {
  mount_point.replaceChildren();

  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.appearance.page_heading;

  const visual_heading = document.createElement("h2");
  visual_heading.textContent = text.appearance.visual_representation_heading;
  const selected_visual_id = read_visual_representation();
  const visual_group = build_visual_representation_choices(
    text.appearance.visual_none_label,
    selected_visual_id,
    (visual_representation) => {
      write_visual_representation(visual_representation);
    },
  );

  mount_point.append(
    page_heading,
    build_appearance_layout([
      build_appearance_controls(),
      visual_heading,
      visual_group,
    ]),
  );
}
