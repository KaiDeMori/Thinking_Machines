import { log_uncaught_error } from "./diagnostics/file_log";
import type { Storage_failure } from "./storage/seam/storage_failure";
import { register_storage_failure_handler } from "./storage/seam/storage_failure";
import { render_storage_failure_notice } from "./storage_failure_notice";
import { claim_halt_notice, release_halt_notice_claim } from "./halt_notice_latch";

let notice_was_rendered = false;

export function install_storage_failure_halt(application_root: HTMLElement): void {
  notice_was_rendered = false;
  release_halt_notice_claim();
  register_storage_failure_handler((failure: Storage_failure) => {
    console.error(failure);
    // The notice keeps the whole message, which quotes the stored value and stays in the browser. The log entry names the store, the field and the reason, and not the value.
    log_uncaught_error({ source: "storage_failure", detail: failure.description_without_stored_value });
    // A failure behind a notice that is already up is still worth logging, so the claim is taken after the log and before the render.
    if (!claim_halt_notice()) return;
    const phase = application_root.hasChildNodes() ? "mid_session" : "boot";
    render_storage_failure_notice(application_root, failure.message, phase);
    notice_was_rendered = true;
  });
}

export function storage_failure_notice_was_rendered(): boolean {
  return notice_was_rendered;
}
