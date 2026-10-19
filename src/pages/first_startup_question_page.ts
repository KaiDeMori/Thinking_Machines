import type { Navigate } from "../app_router";
import { current_UI_strings } from "../localisation/current_UI_strings";

// The question of the first startup, reached after the API key page while no personal data is stored: whether the person is new here or brings a Backup, two inline buttons and nothing else. The one for a new person enters onboarding at the language step; the one for a Backup opens the restore page.
export function render_first_startup_question_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const text = current_UI_strings();

  const new_here_button = document.createElement("button");
  new_here_button.type = "button";
  new_here_button.textContent = text.first_startup_question.new_here;
  new_here_button.addEventListener("click", () => navigate({ name: "onboarding", step: "language" }));

  const has_backup_button = document.createElement("button");
  has_backup_button.type = "button";
  has_backup_button.textContent = text.first_startup_question.has_backup;
  has_backup_button.addEventListener("click", () => navigate({ name: "first_startup_restore" }));

  // The buttons stand in one container in the page flow, as the intent buttons of the conversation start do.
  const answer_buttons_container = document.createElement("div");
  answer_buttons_container.append(new_here_button, has_backup_button);

  mount_point.append(answer_buttons_container);
}
