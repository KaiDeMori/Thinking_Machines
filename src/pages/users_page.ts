import type { Navigate } from "../app_router";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { read_current_user, read_named_users, set_current_user, type Stored_user } from "../storage/user_store";
import { load_custom_styles_for_current_user } from "../thinking_visuals/custom_styles";

export function render_users_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const current_user = read_current_user();
  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.users.page_heading;

  const users_container = document.createElement("div");
  for (const user of read_named_users()) {
    users_container.append(build_user_entry(user, current_user, navigate));
  }

  const create_user_button = document.createElement("button");
  create_user_button.type = "button";
  create_user_button.textContent = text.users.create_new_user;
  create_user_button.addEventListener("click", () => navigate({ name: "onboarding", step: "language" }));

  const back_to_home_button = document.createElement("button");
  back_to_home_button.type = "button";
  back_to_home_button.textContent = text.common.back_to_home;
  back_to_home_button.addEventListener("click", () => navigate({ name: "home" }));

  mount_point.append(page_heading, users_container, create_user_button, back_to_home_button);
}

function build_user_entry(
  user: Stored_user,
  current_user: Stored_user | null,
  navigate: Navigate,
): HTMLButtonElement {
  const entry_button = document.createElement("button");
  entry_button.type = "button";
  entry_button.textContent = user.username;
  entry_button.classList.toggle("selected", user.user_id === current_user?.user_id);
  entry_button.addEventListener("click", () => {
    set_current_user(user.user_id);
    void load_custom_styles_for_current_user();
    navigate({ name: "home" });
  });
  return entry_button;
}
