import "../styles/users.css";
import type { Navigate } from "../app_router";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { delete_user } from "../storage/user_deletion";
import {
  read_current_user,
  read_current_user_id,
  read_named_users,
  set_current_user,
  type Stored_user,
} from "../storage/user_store";
import { load_custom_styles_for_current_user } from "../thinking_visuals/custom_styles";

export function render_users_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const current_user = read_current_user();
  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.users.page_heading;

  const users_list = document.createElement("div");
  users_list.className = "users-list";
  for (const user of read_named_users()) {
    users_list.append(build_user_row(user, current_user, mount_point, navigate));
  }

  const create_user_button = document.createElement("button");
  create_user_button.type = "button";
  create_user_button.textContent = text.users.create_new_user;
  create_user_button.addEventListener("click", () => navigate({ name: "onboarding", step: "language" }));

  mount_point.append(page_heading, users_list, create_user_button);
}

// A button cannot nest a button, so the delete control is the entry button's sibling in the row.
function build_user_row(
  user: Stored_user,
  current_user: Stored_user | null,
  mount_point: HTMLElement,
  navigate: Navigate,
): HTMLDivElement {
  const text = current_UI_strings();
  const row = document.createElement("div");
  row.className = "users-list__row";

  const entry_button = document.createElement("button");
  entry_button.type = "button";
  entry_button.className = "users-list__entry";
  entry_button.textContent = user.username;
  entry_button.classList.toggle("selected", user.user_id === current_user?.user_id);
  entry_button.addEventListener("click", () => {
    set_current_user(user.user_id);
    void load_custom_styles_for_current_user();
    navigate({ name: "home" });
  });

  const delete_button = document.createElement("button");
  delete_button.type = "button";
  delete_button.className = "users-list__delete";
  delete_button.textContent = "×";
  delete_button.title = text.users.delete_user;
  delete_button.addEventListener("click", async () => {
    if (!confirm(text.users.confirm_delete_user(user.username))) return;
    const deleted_was_current = read_current_user_id() === user.user_id;
    await delete_user(user.user_id);
    // Runs in every branch: the cache is keyed by whoever is current and holds object URLs of the deleted
    // user's images when that user was current; when nothing is current it falls back to the gallery id,
    // which is harmless.
    void load_custom_styles_for_current_user();
    if (!deleted_was_current) {
      render_users_page(mount_point, navigate);
    } else if (read_current_user() !== null) {
      navigate({ name: "home" });
    } else {
      navigate({ name: "onboarding", step: "language" });
    }
  });

  row.append(entry_button, delete_button);
  return row;
}
