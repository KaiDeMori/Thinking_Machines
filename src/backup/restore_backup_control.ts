import { current_UI_strings, type UI_strings } from "../localisation/current_UI_strings";
import { Backup_from_a_later_version_error } from "./archive_validation";
import { Backup_archive_error, Backup_format_version_error } from "./backup_archive";
import { Persistence_schema_error } from "./persisted_state_transfer";
import { restore_from_backup_file } from "./restore_backup";

const backup_file_extension = ".zip";

/**
 * The restore button with its file picker and status line — one control shared by the backup page, the technical configuration page while no personal data is stored, and the restore page of the first startup.
 * A completed restore reloads the page: every in-memory cache is rebuilt from storage, and the app comes back exactly where the backup was taken.
 */
export function build_restore_backup_control(): HTMLElement {
  const text = current_UI_strings();

  const container = document.createElement("div");

  const file_input = document.createElement("input");
  file_input.type = "file";
  file_input.accept = backup_file_extension;
  file_input.hidden = true;

  const restore_button = document.createElement("button");
  restore_button.type = "button";
  restore_button.textContent = text.backup_restore.restore_from_file;
  restore_button.addEventListener("click", () => file_input.click());

  const status_line = document.createElement("p");

  file_input.addEventListener("change", () => {
    const file = file_input.files?.[0];
    // Cleared at once, so picking the same file again still fires a change.
    file_input.value = "";
    if (file) void run_restore(file);
  });

  async function run_restore(file: File): Promise<void> {
    restore_button.disabled = true;
    status_line.textContent = text.backup_restore.restoring;
    try {
      const outcome = await restore_from_backup_file(file, {
        confirm_overwrite: (created_at) => confirm(text.backup_restore.confirm_overwrite(created_at)),
      });
      if (outcome === "restored") {
        location.reload();
        return;
      }
      status_line.textContent = "";
    } catch (error) {
      status_line.textContent = describe_restore_failure(error, text);
    } finally {
      restore_button.disabled = false;
    }
  }

  container.append(restore_button, file_input, status_line);
  return container;
}

function describe_restore_failure(error: unknown, text: UI_strings): string {
  if (error instanceof Backup_from_a_later_version_error) return describe_backup_from_a_later_version(error);
  if (error instanceof Backup_format_version_error) {
    return text.backup_restore.backup_format_mismatch(error.archive_version, error.supported_version);
  }
  if (error instanceof Backup_archive_error && error.failure === "unreadable") {
    return text.backup_restore.not_a_backup;
  }
  if (error instanceof Persistence_schema_error) return text.backup_restore.schema_mismatch;
  return text.backup_restore.restore_failed(error instanceof Error ? error.message : String(error));
}

// In the words of the database upgrade notice for stored data of a later version, and in English like it, since the one person who ever sees this is the one who can explain how it happened.
function describe_backup_from_a_later_version(error: Backup_from_a_later_version_error): string {
  return (
    "Welcome back, time traveller. This backup was written by a later version of this application than the one running here: " +
    `database schema version ${String(error.archived_database_version)}, and this build opens version ${String(error.this_build_database_version)}. ` +
    "Nothing has been changed or deleted. If time travel was not involved, this is a defect, and it is one nobody has seen before. " +
    "Both numbers are the whole story — please report them."
  );
}
