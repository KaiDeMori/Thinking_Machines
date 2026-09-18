import { create_backup_download } from "../backup/create_backup";
import { build_restore_backup_control } from "../backup/restore_backup_control";
import { current_UI_strings } from "../localisation/current_UI_strings";

export function render_backup_restore_page(mount_point: HTMLElement): void {
  mount_point.replaceChildren();

  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.backup_restore.page_heading;

  const backup_heading = document.createElement("h2");
  backup_heading.textContent = text.backup_restore.backup_heading;

  const backup_explanation = document.createElement("p");
  backup_explanation.textContent = text.backup_restore.backup_explanation;

  const create_backup_button = document.createElement("button");
  create_backup_button.type = "button";
  create_backup_button.textContent = text.backup_restore.create_backup;

  const backup_status_line = document.createElement("p");

  create_backup_button.addEventListener("click", () => {
    void run_backup();
  });

  async function run_backup(): Promise<void> {
    create_backup_button.disabled = true;
    try {
      const filename = await create_backup_download();
      backup_status_line.textContent = text.common.download_started(filename);
    } catch (error) {
      backup_status_line.textContent = text.backup_restore.backup_failed(
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      create_backup_button.disabled = false;
    }
  }

  const restore_heading = document.createElement("h2");
  restore_heading.textContent = text.backup_restore.restore_heading;

  const restore_explanation = document.createElement("p");
  restore_explanation.textContent = text.backup_restore.restore_explanation;

  mount_point.append(
    page_heading,
    backup_heading,
    backup_explanation,
    create_backup_button,
    backup_status_line,
    restore_heading,
    restore_explanation,
    build_restore_backup_control(),
  );
}
