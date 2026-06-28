import type { Navigate } from "../app_router";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { locale_options, resolve_locale_id } from "../localisation/locale";
import { read_current_user, update_current_user } from "../storage/user_store";
import {
  no_visual_representation_id,
  resolve_visual_representation,
} from "../visual_representation/visual_representation_catalog";
import { visual_representation_label, visual_representation_option_ids } from "./appearance_options";
import { build_appearance_controls, build_appearance_layout } from "./appearance_controls";

// The per-user Appearance settings, reachable from Configuration. The page heading sits full-width
// above a two-column layout (see build_appearance_layout): a left rail of all the controls beside the
// live preview, which sticks in view on the right as the rail scrolls. The rail leads with Language,
// which uniquely re-renders the page in place on change (it changes every other word on the page),
// then the shared appearance controls — theme, reading font, code font, and text size — then the
// visual representation, and finally Back. Everything here is the current user's own and is applied
// live as it changes.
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
  language_heading.id = "appearance-language";
  language_heading.textContent = text.appearance.language_heading;
  const language_group = build_option_group(
    locale_options.map((locale) => ({ id: locale.id, label: locale.endonym })),
    resolve_locale_id(current_user.language),
    (language) => {
      update_current_user({ language });
      render_user_appearance_page(mount_point, navigate);
    },
    "appearance-language",
  );

  const visual_heading = document.createElement("h2");
  visual_heading.id = "appearance-visual";
  visual_heading.textContent = text.appearance.visual_representation_heading;
  const selected_visual_id =
    resolve_visual_representation(current_user.visual_representation)?.id ?? no_visual_representation_id;
  const visual_group = build_option_group(
    visual_representation_option_ids.map((id) => ({
      id,
      label: visual_representation_label(id, text.appearance.visual_none_label),
    })),
    selected_visual_id,
    (visual_representation) => {
      update_current_user({ visual_representation });
    },
    "appearance-visual",
  );

  const back_to_config_button = document.createElement("button");
  back_to_config_button.type = "button";
  back_to_config_button.textContent = text.common.back_to_configuration;
  back_to_config_button.addEventListener("click", () => navigate({ name: "config_hub" }));

  mount_point.append(
    page_heading,
    build_appearance_layout([
      language_heading,
      language_group,
      build_appearance_controls(),
      visual_heading,
      visual_group,
      back_to_config_button,
    ]),
  );
}

interface Labeled_option {
  id: string;
  label: string;
}

// A group of mutually-exclusive option buttons reflecting the current selection via aria-pressed;
// clicking selects one and records its id, leaving the user on the page to keep adjusting. The row is
// a labelled role="group" so assistive tech announces which setting it controls.
function build_option_group(
  options: readonly Labeled_option[],
  selected_id: string,
  on_select: (id: string) => void,
  labelledby_id: string,
): HTMLDivElement {
  const group = document.createElement("div");
  group.setAttribute("role", "group");
  group.setAttribute("aria-labelledby", labelledby_id);
  const buttons = new Map<string, HTMLButtonElement>();

  const reflect_selection = (chosen_id: string) => {
    for (const [id, button] of buttons) {
      button.setAttribute("aria-pressed", String(id === chosen_id));
    }
  };

  for (const option of options) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = option.label;
    button.setAttribute("aria-pressed", String(option.id === selected_id));
    button.addEventListener("click", () => {
      on_select(option.id);
      reflect_selection(option.id);
    });
    buttons.set(option.id, button);
    group.append(button);
  }

  return group;
}
