import "./styles/storage_failure_notice.css";

export type Storage_failure_phase = "boot" | "mid_session";

/**
 * Replaces the application when stored data cannot be read.
 * Written in English regardless of the selected language, because error text is never translated.
 */
export function render_storage_failure_notice(
  mount_point: HTMLElement,
  detail: string,
  phase: Storage_failure_phase = "boot",
): void {
  mount_point.replaceChildren();

  const heading = document.createElement("h1");
  heading.textContent = "Stored data could not be read";

  const explanation = document.createElement("p");
  explanation.textContent =
    phase === "boot"
      ? "The application stopped before it did anything, so nothing stored has been changed or deleted. This cannot be repaired automatically."
      : "The application stopped at a storage operation that failed, so nothing was written or deleted on that operation. This cannot be repaired automatically.";

  const next_step = document.createElement("p");
  next_step.textContent =
    "Your data is still in this browser. Clearing the browser's site data deletes all Otis data.";

  const detail_block = document.createElement("pre");
  detail_block.className = "storage-failure-detail";
  detail_block.textContent = detail;

  mount_point.append(heading, explanation, next_step, detail_block);
}
