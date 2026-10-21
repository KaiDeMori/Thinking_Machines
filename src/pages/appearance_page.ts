import { current_UI_strings } from "../localisation/current_UI_strings";
import {
  cache_clock_face_ids,
  read_cache_clock_face,
  read_visual_representation,
  write_cache_clock_face,
  write_visual_representation,
} from "../storage/preference_store";
import { create_cache_clock_face } from "../ui/cache_clock_faces";
import { build_appearance_controls, build_appearance_layout } from "./appearance_controls";
import { build_visual_representation_choices } from "./visual_representation_choice";

// The cache clock's face, an expert group: one button per face, each showing its face half run
// out, with the chosen one marked. A choice is stored and shows on the next prompt box.
function build_cache_clock_face_group(heading_text: string, face_title: string, remaining_word: string): HTMLElement {
  const group = document.createElement("div");
  group.className = "expert";
  const heading = document.createElement("h2");
  heading.textContent = heading_text;
  const row = document.createElement("div");
  row.className = "appearance-cache-clock-faces";

  const buttons = new Map<string, HTMLButtonElement>();
  for (const face_id of cache_clock_face_ids) {
    const button = document.createElement("button");
    button.type = "button";
    const face = create_cache_clock_face(face_id, face_title, remaining_word);
    face.render({ fraction_run_out: 0.5, minutes_left: 30 });
    button.append(face.element);
    button.classList.toggle("selected", face_id === read_cache_clock_face());
    button.addEventListener("click", () => {
      write_cache_clock_face(face_id);
      for (const [id, each] of buttons) each.classList.toggle("selected", id === face_id);
    });
    buttons.set(face_id, button);
    row.append(button);
  }

  group.append(heading, row);
  return group;
}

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
      build_cache_clock_face_group(
        text.appearance.cache_clock_heading,
        text.prompt_box.cache_clock_title,
        text.prompt_box.cache_remaining,
      ),
    ]),
  );
}
