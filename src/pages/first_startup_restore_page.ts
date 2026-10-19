import type { Navigate } from "../app_router";
import { build_restore_backup_control } from "../backup/restore_backup_control";
import { current_UI_strings } from "../localisation/current_UI_strings";

// The restore of the first startup, opened from its question page: the heading, the restore control, and beneath it one inline button back to the question page. A completed restore reloads the page; the API key is stored by then, so the reload enters at the initial route.
export function render_first_startup_restore_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.technical_config.restore_backup_heading;

  const back_button = document.createElement("button");
  back_button.type = "button";
  back_button.textContent = text.first_startup_restore.back;
  back_button.addEventListener("click", () => navigate({ name: "first_startup_question" }));

  mount_point.append(page_heading, build_restore_backup_control(), back_button);
}
