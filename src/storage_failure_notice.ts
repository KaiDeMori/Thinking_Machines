/**
 * Replaces the application when persisted user data cannot be read.
 * Written in English regardless of the selected language, because the language is itself a user record and is unreadable in exactly this situation.
 */
export function render_storage_failure_notice(mount_point: HTMLElement, detail: string): void {
  mount_point.replaceChildren();

  const heading = document.createElement("h1");
  heading.textContent = "Stored data could not be read";

  const explanation = document.createElement("p");
  explanation.textContent =
    "The application stopped before it did anything, so nothing stored has been changed or deleted. This cannot be repaired automatically.";

  const detail_block = document.createElement("pre");
  detail_block.textContent = detail;

  mount_point.append(heading, explanation, detail_block);
}
