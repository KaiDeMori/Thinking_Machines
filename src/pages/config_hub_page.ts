import type { Navigate } from "../app_router";

// The configuration hub: per-user Users, the per-install Technical config, and a link to
// re-read the intro (see planning/application_pages_and_navigation.md).
export function render_config_hub_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const page_heading = document.createElement("h1");
  page_heading.textContent = "Configuration";

  const users_button = document.createElement("button");
  users_button.type = "button";
  users_button.textContent = "Users";
  users_button.addEventListener("click", () => navigate({ name: "users" }));

  const appearance_button = document.createElement("button");
  appearance_button.type = "button";
  appearance_button.textContent = "Appearance";
  appearance_button.addEventListener("click", () => navigate({ name: "appearance" }));

  const technical_config_button = document.createElement("button");
  technical_config_button.type = "button";
  technical_config_button.textContent = "Technical config";
  technical_config_button.addEventListener("click", () => navigate({ name: "technical_config" }));

  const reread_intro_button = document.createElement("button");
  reread_intro_button.type = "button";
  reread_intro_button.textContent = "Re-read the intro";
  reread_intro_button.addEventListener("click", () => navigate({ name: "reread_intro" }));

  const back_to_home_button = document.createElement("button");
  back_to_home_button.type = "button";
  back_to_home_button.textContent = "Back to Home";
  back_to_home_button.addEventListener("click", () => navigate({ name: "home" }));

  mount_point.append(
    page_heading,
    users_button,
    appearance_button,
    technical_config_button,
    reread_intro_button,
    back_to_home_button,
  );
}
