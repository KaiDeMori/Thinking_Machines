import type { Navigate } from "../app_router";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { clear_active_topic_pointer, clear_turn_draft } from "../storage/topic_store";
import { read_current_user, read_named_users, set_current_user, type Stored_user } from "../storage/user_store";

// Switch between users or create a new one. Each user keeps a separate shelf and character
// sheet; switching lands on Home with no active Topic (see planning/data_and_storage.md).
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
  // The new-user flow begins with the language choice (its bare first step), then the name.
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
  entry_button.setAttribute("aria-pressed", String(user.user_id === current_user?.user_id));
  entry_button.addEventListener("click", () => {
    set_current_user(user.user_id);
    clear_active_topic_pointer();
    clear_turn_draft();
    navigate({ name: "home" });
  });
  return entry_button;
}
