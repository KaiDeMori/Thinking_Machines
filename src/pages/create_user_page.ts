import type { Navigate } from "../app_router";
import { current_UI_strings } from "../localisation/current_UI_strings";
import {
  clear_pending_onboarding_language,
  create_user,
  read_pending_onboarding_language,
  update_current_user,
} from "../storage/user_store";

// Create a user from a freely-chosen nickname, then chain into onboarding. Reached from the
// language step — the first thing a new user does — so the interface (and this page) already speaks
// the chosen language; the choice is applied to the new user here (see
// planning/application_pages_and_navigation.md and planning/new_user_onboarding.md).
export function render_create_user_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.create_user.page_heading;

  const nickname_label = document.createElement("label");
  nickname_label.htmlFor = "nickname_input";
  nickname_label.textContent = text.create_user.nickname_label;

  const nickname_input = document.createElement("input");
  nickname_input.id = "nickname_input";
  nickname_input.type = "text";

  const status_line = document.createElement("p");
  status_line.setAttribute("role", "status");

  const create_button = document.createElement("button");
  create_button.type = "button";
  create_button.textContent = text.create_user.create;
  // The app-wide keyboard handler submits the nickname field through this button (Enter or
  // Ctrl/Cmd+Enter, since it is single-line). See src/input_shortcuts.ts.
  create_button.dataset.submitShortcut = "";
  create_button.addEventListener("click", () => {
    const nickname = nickname_input.value.trim();
    if (!nickname) {
      status_line.textContent = text.create_user.nickname_required;
      return;
    }
    create_user(nickname);
    // Language was chosen first (the bare language step) and held until the user existed; apply it
    // now, then clear the transient slot. Onboarding continues with the theme choice.
    const pending_language = read_pending_onboarding_language();
    if (pending_language) update_current_user({ language: pending_language });
    clear_pending_onboarding_language();
    navigate({ name: "onboarding", step: "theme" });
  });

  mount_point.append(
    page_heading,
    nickname_label,
    document.createElement("br"),
    nickname_input,
    create_button,
    status_line,
  );
}
