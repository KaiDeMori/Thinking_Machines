import type { Navigate } from "../app_router";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { build_welcome_content } from "./onboarding/welcome_step";

export function render_reread_intro_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const back_to_config_button = document.createElement("button");
  back_to_config_button.type = "button";
  back_to_config_button.textContent = current_UI_strings().common.back_to_configuration;
  back_to_config_button.addEventListener("click", () => navigate({ name: "config_hub" }));

  mount_point.append(build_welcome_content(), back_to_config_button);
}
