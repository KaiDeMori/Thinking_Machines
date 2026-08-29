/**
 * Asks the browser to warn before the page unloads while a guarded span is active.
 * Browsers show only their own generic leave-site dialog — custom text is ignored — but the
 * dialog interrupts the reflexive reload that would discard a paid, not-yet-persisted reply
 * and re-send the whole turn on the next load. A counter keeps the warning correct when
 * guarded spans overlap.
 */

let active_guard_count = 0;

function warn_before_unload(event: BeforeUnloadEvent): void {
  event.preventDefault();
  event.returnValue = "";
}

export function begin_unload_guard(): void {
  active_guard_count += 1;
  if (active_guard_count === 1) {
    window.addEventListener("beforeunload", warn_before_unload);
  }
}

export function end_unload_guard(): void {
  if (active_guard_count === 0) return;
  active_guard_count -= 1;
  if (active_guard_count === 0) {
    window.removeEventListener("beforeunload", warn_before_unload);
  }
}
