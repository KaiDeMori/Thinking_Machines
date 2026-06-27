import type { Navigate } from "../../app_router";
import { current_UI_strings } from "../../localisation/current_UI_strings";
import { promote_onboarding_user_to_current, update_onboarding_user } from "../../storage/user_store";

// The new user names themselves, after language and theme are already set on their in-progress
// record. The name is the last thing the record was missing, so saving it promotes the record to
// the chosen user; until then an abandoned flow never disturbs whoever is currently chosen (see
// planning/new_user_onboarding.md). Onboarding continues with the visual-representation choice.
export function render_name_step(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.create_user.page_heading;

  const username_label = document.createElement("label");
  username_label.htmlFor = "username_input";
  username_label.textContent = text.create_user.username_label;

  const username_input = document.createElement("input");
  username_input.id = "username_input";
  username_input.type = "text";

  const status_line = document.createElement("p");
  status_line.setAttribute("role", "status");

  const create_button = document.createElement("button");
  create_button.type = "button";
  create_button.textContent = text.create_user.create;
  // The app-wide keyboard handler submits the name field through this button (Enter or
  // Ctrl/Cmd+Enter, since it is single-line). See src/input_shortcuts.ts.
  create_button.dataset.submitShortcut = "";
  create_button.addEventListener("click", () => {
    const username = username_input.value.trim();
    if (!username) {
      status_line.textContent = text.create_user.username_required;
      return;
    }
    update_onboarding_user({ username });
    promote_onboarding_user_to_current();
    navigate({ name: "onboarding", step: "visual_representation" });
  });

  mount_point.append(
    page_heading,
    username_label,
    document.createElement("br"),
    username_input,
    create_button,
    status_line,
  );
}
