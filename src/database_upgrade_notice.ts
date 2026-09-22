import "./styles/storage_failure_notice.css";

/**
 * Replaces the application when the stored data is at a schema version this build does not open.
 * Written in English regardless of the selected language, for the same reason the unreadable-data notice is: the language is itself a user record, and this notice appears before any record is read.
 */
export function render_database_upgrade_notice(
  mount_point: HTMLElement,
  parts: { stored_version: number; opened_version: number },
): void {
  mount_point.replaceChildren();

  const heading = document.createElement("h1");
  heading.textContent = "Stored data could not be opened";

  const explanation = document.createElement("p");
  explanation.textContent = "The stored data was written under a different schema version. Nothing has been changed or deleted.";

  const detail_block = document.createElement("pre");
  detail_block.className = "storage-failure-detail";
  detail_block.textContent = `Stored data: version ${String(parts.stored_version)}\nThis build: version ${String(parts.opened_version)}`;

  mount_point.append(heading, explanation, detail_block);
}
