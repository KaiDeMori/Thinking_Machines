import "./styles/storage_failure_notice.css";
import { build_delete_all_data_button } from "./delete_all_data_button";

/**
 * Replaces the application when the stored data is at a schema version this build does not open.
 * Written in English regardless of the selected language, for the same reason the unreadable-data notice is: error text is never translated.
 */
export function render_database_upgrade_notice(
  mount_point: HTMLElement,
  parts: { stored_version: number; opened_version: number },
): void {
  mount_point.replaceChildren();

  // Stored data from a later version cannot arise on a machine that only moves forward through time, so the one person who ever sees this deserves to be told what it looks like from here — and is the one person who can explain how it happened.
  const data_is_from_a_later_version = parts.stored_version > parts.opened_version;

  const heading = document.createElement("h1");
  heading.textContent = data_is_from_a_later_version ? "Welcome back, time traveller" : "Stored data could not be opened.";

  const explanation = document.createElement("p");
  explanation.textContent = data_is_from_a_later_version
    ? "The stored data was written by a later version of this application than the one running here. Nothing has been changed or deleted."
    : "The stored data was written under a different database schema version. Nothing has been changed or deleted.";

  const detail_block = document.createElement("pre");
  detail_block.className = "storage-failure-detail";
  detail_block.textContent = `Database schema version\nStored data: ${String(parts.stored_version)}\nThis build: ${String(parts.opened_version)}`;

  mount_point.append(heading, explanation, detail_block);

  if (data_is_from_a_later_version) {
    const remark = document.createElement("p");
    remark.textContent =
      "If time travel was not involved, this is a defect, and it is one nobody has seen before. Both numbers above are the whole story — please report them.";
    mount_point.append(remark);
  }

  mount_point.append(build_delete_all_data_button());
}
