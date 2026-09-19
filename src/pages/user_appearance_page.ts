import type { Navigate } from "../app_router";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { apply_current_user_document_language } from "../localisation/document_language";
import { locale_options, resolve_locale_id } from "../localisation/locale";
import { read_current_user, update_current_user } from "../storage/user_store";
import {
  no_visual_representation_id,
  resolve_visual_representation,
} from "../visual_representation/visual_representation_catalog";
import { build_appearance_controls, build_appearance_layout } from "./appearance_controls";
import { build_visual_representation_choices } from "./visual_representation_choice";

export function render_user_appearance_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const current_user = read_current_user();
  if (!current_user) {
    navigate({ name: "home" });
    return;
  }

  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.appearance.page_heading;

  const language_heading = document.createElement("h2");
  language_heading.textContent = text.appearance.language_heading;
  const language_group = build_option_group(
    locale_options.map((locale) => ({ id: locale.id, label: locale.endonym })),
    resolve_locale_id(current_user.language),
    (language) => {
      update_current_user({ language });
      apply_current_user_document_language();
      render_user_appearance_page(mount_point, navigate);
    },
  );

  const visual_heading = document.createElement("h2");
  visual_heading.textContent = text.appearance.visual_representation_heading;
  const selected_visual_id =
    resolve_visual_representation(current_user.visual_representation)?.id ?? no_visual_representation_id;
  const visual_group = build_visual_representation_choices(
    text.appearance.visual_none_label,
    selected_visual_id,
    (visual_representation) => {
      update_current_user({ visual_representation });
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
