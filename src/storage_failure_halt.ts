import { describe_thrown_value } from "./diagnostics/uncaught_error_logging";
import { log_uncaught_error } from "./diagnostics/file_log";
import type { Storage_failure } from "./storage/seam/storage_failure";
import { register_storage_failure_handler } from "./storage/seam/storage_failure";
import { render_storage_failure_notice } from "./storage_failure_notice";

let notice_was_rendered = false;

export function install_storage_failure_halt(application_root: HTMLElement): void {
  notice_was_rendered = false;
  register_storage_failure_handler((failure: Storage_failure) => {
    console.error(failure);
    log_uncaught_error({ source: "storage_failure", detail: describe_thrown_value(failure) });
    const phase = application_root.hasChildNodes() ? "mid_session" : "boot";
    render_storage_failure_notice(application_root, failure.message, phase);
    notice_was_rendered = true;
  });
}

export function storage_failure_notice_was_rendered(): boolean {
  return notice_was_rendered;
}
