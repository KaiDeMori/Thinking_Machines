import type { Navigate } from "../app_router";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { locale_options, resolve_locale_id } from "../localisation/locale";
import { read_current_user, update_current_user } from "../storage/user_store";
import { apply_current_user_theme, resolve_theme_id } from "../theme/theme_application";
import {
  no_visual_representation_id,
  resolve_visual_representation,
} from "../visual_representation/visual_representation_catalog";
import {
  theme_option_ids,
  visual_representation_label,
  visual_representation_option_ids,
} from "./appearance_options";

// The per-user Appearance settings, reachable from Configuration. The same choices made once
// during onboarding become editable here: changing the theme applies it live; changing the visual
// representation is recorded for when the images exist. Each option is stored as its stable id and
// shown with a localised label; the current selection is found by resolving the stored value (which
// may be a legacy label) back to its id. Everything here is the current user's own.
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

  // Language is the most impactful presentation choice (it changes every other word on the page),
  // so it sits first and, uniquely, re-renders the page in place on change: the user sees the whole
  // surface switch language at once. The choice is stored as a stable locale id; the buttons show
  // each language's own name (an endonym), never translated.
  const language_heading = document.createElement("h2");
  language_heading.textContent = text.appearance.language_heading;
  const language_group = build_option_group(
    locale_options.map((locale) => ({ id: locale.id, label: locale.endonym })),
    resolve_locale_id(current_user.language),
    (language) => {
      update_current_user({ language });
      render_user_appearance_page(mount_point, navigate);
    },
  );

  const theme_heading = document.createElement("h2");
  theme_heading.textContent = text.appearance.theme_heading;
  const theme_group = build_option_group(
    theme_option_ids.map((id) => ({ id, label: text.appearance.theme_options[id] })),
    resolve_theme_id(current_user.theme),
    (theme) => {
      update_current_user({ theme });
      apply_current_user_theme();
    },
  );

  const visual_heading = document.createElement("h2");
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
  );

  const back_to_config_button = document.createElement("button");
  back_to_config_button.type = "button";
  back_to_config_button.textContent = text.common.back_to_configuration;
  back_to_config_button.addEventListener("click", () => navigate({ name: "config_hub" }));

  mount_point.append(
    page_heading,
    language_heading,
    language_group,
    theme_heading,
    theme_group,
    visual_heading,
    visual_group,
    back_to_config_button,
  );
}

interface Labeled_option {
  id: string;
  label: string;
}

// A group of mutually-exclusive option buttons reflecting the current selection via aria-pressed;
// clicking selects one and records its id, leaving the user on the page to keep adjusting and to
// see the effect.
function build_option_group(
  options: readonly Labeled_option[],
  selected_id: string,
  on_select: (id: string) => void,
): HTMLDivElement {
  const group = document.createElement("div");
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
