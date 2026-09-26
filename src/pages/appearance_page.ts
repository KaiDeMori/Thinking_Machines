import type { Navigate } from "../app_router";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { apply_document_language } from "../localisation/document_language";
import { locale_options } from "../localisation/locale";
import {
  read_language,
  read_visual_representation,
  write_language,
  write_visual_representation,
} from "../storage/preference_store";
import { build_appearance_controls, build_appearance_layout } from "./appearance_controls";
import { build_visual_representation_choices } from "./visual_representation_choice";

export function render_appearance_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.appearance.page_heading;

  const language_heading = document.createElement("h2");
  language_heading.textContent = text.appearance.language_heading;
  const language_group = build_option_group(
    locale_options.map((locale) => ({ id: locale.id, label: locale.endonym })),
    read_language(),
    (language) => {
      write_language(language);
      apply_document_language();
      render_appearance_page(mount_point, navigate);
    },
  );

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
      language_heading,
      language_group,
      build_appearance_controls(),
      visual_heading,
      visual_group,
    ]),
  );
}

interface Labeled_option {
  id: string;
  label: string;
}

function build_option_group(
  options: readonly Labeled_option[],
  selected_id: string,
  on_select: (id: string) => void,
): HTMLDivElement {
  const group = document.createElement("div");
  const buttons = new Map<string, HTMLButtonElement>();

  const reflect_selection = (chosen_id: string) => {
    for (const [id, button] of buttons) {
      button.classList.toggle("selected", id === chosen_id);
    }
  };

  for (const option of options) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = option.label;
    button.classList.toggle("selected", option.id === selected_id);
    button.addEventListener("click", () => {
      on_select(option.id);
      reflect_selection(option.id);
    });
    buttons.set(option.id, button);
    group.append(button);
  }

  return group;
}
