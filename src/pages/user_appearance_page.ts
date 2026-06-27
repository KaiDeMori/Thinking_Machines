import type { Navigate } from "../app_router";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { read_current_user, update_current_user } from "../storage/user_store";
import { apply_current_user_theme } from "../theme/theme_application";
import { theme_options, visual_representation_options } from "./appearance_options";

// The per-user Appearance settings, reachable from Configuration. The same choices made once
// during onboarding become editable here: changing the theme
// applies it live; changing the visual representation is recorded for when the images exist.
// Everything here is the current user's own, never a shared setting.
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

  const theme_heading = document.createElement("h2");
  theme_heading.textContent = text.appearance.theme_heading;
  const theme_group = build_option_group(theme_options, current_user.theme, (theme) => {
    update_current_user({ theme });
    apply_current_user_theme();
  });

  const visual_heading = document.createElement("h2");
  visual_heading.textContent = text.appearance.visual_representation_heading;
  const visual_group = build_option_group(
    visual_representation_options,
    current_user.visual_representation,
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
    theme_heading,
    theme_group,
    visual_heading,
    visual_group,
    back_to_config_button,
  );
}

// A group of mutually-exclusive option buttons reflecting the current selection via
// aria-pressed; clicking selects one and records it, leaving the user on the page to keep
// adjusting and to see the effect.
function build_option_group(
  options: readonly string[],
  selected: string | null,
  on_select: (option: string) => void,
): HTMLDivElement {
  const group = document.createElement("div");
  const buttons = new Map<string, HTMLButtonElement>();

  const reflect_selection = (chosen: string) => {
    for (const [option, button] of buttons) {
      button.setAttribute("aria-pressed", String(option === chosen));
    }
  };

  for (const option of options) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = option;
    button.setAttribute("aria-pressed", String(option === selected));
    button.addEventListener("click", () => {
      on_select(option);
      reflect_selection(option);
    });
    buttons.set(option, button);
    group.append(button);
  }

  return group;
}
