import { create_backup_download } from "./backup/create_backup";
import { log_version_check_event } from "./diagnostics/file_log";
import { describe_thrown_value } from "./diagnostics/uncaught_error_logging";
import { apply_font } from "./fonts/font_application";
import { current_UI_strings } from "./localisation/current_UI_strings";
import { apply_document_language } from "./localisation/document_language";
import { read_database_versions, type Database_versions } from "./storage/indexed_db";
import { open_and_close_storage_database } from "./storage/seam/database_seam";
import { apply_theme } from "./theme/theme_application";
import { place_forward_step } from "./ui/fixed_actions";
import { mark_this_release_shown } from "./release_dialog";

/**
 * The version check before the first open of the personal data database, run on every page load before anything opens it (src/main.ts): it reads the version the browser holds and acts on it.
 * Resolves when the start may go on. Rejects when the version cannot be read or the Backup cannot be made, with nothing opened at the version of this build and nothing written, and when the open at a raised version fails. A halt of that open shows its own notice; src/main.ts shows every other failure with the storage failure notice.
 */
export async function pass_database_version_check(mount_point: HTMLElement): Promise<void> {
  let versions: Database_versions;
  try {
    versions = await read_database_versions();
  } catch (error) {
    log_version_check_event({ event: "database version could not be read", detail: describe_thrown_value(error) });
    throw error;
  }
  await act_on_database_versions(mount_point, versions);
}

/**
 * The check once the versions are read. Exported for the tests, which hand it a stored version below a version that this build's `database_version` does not reach.
 * No database is a fresh install, and a stored version equal to the version of this build is an ordinary start: both go on at once, and the first open of the start creates or opens the database as on any start. A stored version above it goes on as well, and that open refuses it with the database upgrade notice. A stored version below it waits for the update notice and its one button, "Now", which makes the Backup as a download and then opens the database at the version of this build, so the upgrade handlers run.
 */
export async function act_on_database_versions(mount_point: HTMLElement, versions: Database_versions): Promise<void> {
  log_version_check_event({ event: `database version seen: ${describe_database_versions(versions)}` });
  if (versions.stored_version === null || versions.stored_version >= versions.opened_version) return;
  const now_button = await show_update_notice(mount_point);
  try {
    await make_backup_before_the_raise();
    await open_at_the_raised_version(versions.opened_version);
  } finally {
    // Gone once the press has done its work: before the start goes on, and from beside a halt's notice, which offers no way forward.
    now_button.remove();
  }
  mark_this_release_shown();
}

// Renders the update notice and places its one button as the forward step; resolves with the button once it is pressed, disabled from then on. The notice offers nothing else: no cancel, no close.
function show_update_notice(mount_point: HTMLElement): Promise<HTMLButtonElement> {
  render_update_notice(mount_point);
  log_version_check_event({ event: "update notice shown" });
  return new Promise((resolve) => {
    const now_button = place_forward_step(current_UI_strings().update_notice.now, () => {
      now_button.disabled = true;
      resolve(now_button);
    });
  });
}

// The router applies the theme, the font and the document language on each navigation, and this notice stands before the router starts.
function render_update_notice(mount_point: HTMLElement): void {
  apply_theme();
  apply_font();
  apply_document_language();
  const text = current_UI_strings().update_notice;
  const page_heading = document.createElement("h1");
  page_heading.textContent = text.page_heading;
  mount_point.replaceChildren(
    page_heading,
    build_paragraph(text.storage_change),
    build_paragraph(text.release_words),
    build_paragraph(text.backup_first),
  );
}

function build_paragraph(text: string): HTMLParagraphElement {
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  return paragraph;
}

// The Backup the Backup page makes, read at the version the browser holds, so it holds the records as the earlier build stored them. The archive handed to the browser as a download is all the app can know of it; whether the file lands on disk is not the app's to know.
async function make_backup_before_the_raise(): Promise<void> {
  let filename: string;
  try {
    filename = await create_backup_download({ read_at: "stored_version" });
  } catch (error) {
    log_version_check_event({ event: "Backup failed", detail: describe_thrown_value(error) });
    throw error;
  }
  log_version_check_event({ event: `Backup handed to the browser: ${filename}` });
}

// The open at the version of this build, through the storage seam, in whose version-change step the upgrade handlers run.
async function open_at_the_raised_version(opened_version: number): Promise<void> {
  try {
    await open_and_close_storage_database();
  } catch (error) {
    log_version_check_event({
      event: `database open at version ${String(opened_version)} failed`,
      detail: describe_thrown_value(error),
    });
    throw error;
  }
  log_version_check_event({ event: `database opened at version ${String(opened_version)}` });
}

function describe_database_versions(versions: Database_versions): string {
  const stored_version = versions.stored_version === null ? "none" : String(versions.stored_version);
  return `stored ${stored_version}, this build ${String(versions.opened_version)}`;
}
