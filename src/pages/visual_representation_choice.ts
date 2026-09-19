import { no_visual_representation_id } from "../visual_representation/visual_representation_catalog";
import { build_visual_representation_mugshot_image } from "../visual_representation/visual_representation_scene_image";
import { visual_representation_label, visual_representation_option_ids } from "./appearance_options";

/**
 * One button per representation, mugshot above name, the same on the onboarding step and the Appearance page.
 * "None" gets an empty frame of the mugshot's size, so the row keeps one shape whichever option exists.
 */
export function build_visual_representation_choices(
  none_label: string,
  selected_id: string | null,
  on_choose: (representation_id: string) => void,
): HTMLDivElement {
  const group = document.createElement("div");
  group.className = "visual-representation-choices";
  const buttons = new Map<string, HTMLButtonElement>();

  for (const option_id of visual_representation_option_ids) {
    const button = build_choice_button(option_id, visual_representation_label(option_id, none_label));
    button.classList.toggle("selected", option_id === selected_id);
    button.addEventListener("click", () => {
      for (const [id, other] of buttons) other.classList.toggle("selected", id === option_id);
      on_choose(option_id);
    });
    buttons.set(option_id, button);
    group.append(button);
  }
  return group;
}

function build_choice_button(option_id: string, label: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "visual-representation-choice";

  const portrait =
    option_id === no_visual_representation_id
      ? build_empty_frame()
      : (build_visual_representation_mugshot_image(option_id) ?? build_empty_frame());
  const caption = document.createElement("span");
  caption.className = "visual-representation-choice-label";
  caption.textContent = label;

  button.append(portrait, caption);
  return button;
}

function build_empty_frame(): HTMLSpanElement {
  const frame = document.createElement("span");
  frame.className = "visual-representation-mugshot visual-representation-mugshot-none";
  return frame;
}
