import { describe_thrown_value } from "./diagnostics/uncaught_error_logging";
import { log_uncaught_error } from "./diagnostics/file_log";
import type { Database_upgrade_refused } from "./storage/database_upgrade_refusal";
import { register_database_upgrade_handler } from "./storage/database_upgrade_refusal";
import { render_database_upgrade_notice } from "./database_upgrade_notice";
import { claim_halt_notice, release_halt_notice_claim } from "./halt_notice_latch";

let notice_was_rendered = false;

export function install_database_upgrade_halt(application_root: HTMLElement): void {
  notice_was_rendered = false;
  release_halt_notice_claim();
  register_database_upgrade_handler((refusal: Database_upgrade_refused) => {
    console.error(refusal);
    log_uncaught_error({ source: "database_upgrade_refused", detail: describe_thrown_value(refusal) });
    // A failure behind a notice that is already up is still worth logging, so the claim is taken after the log and before the render.
    if (!claim_halt_notice()) return;
    render_database_upgrade_notice(application_root, {
      stored_version: refusal.stored_version,
      opened_version: refusal.opened_version,
    });
    notice_was_rendered = true;
  });
}

export function database_upgrade_notice_was_rendered(): boolean {
  return notice_was_rendered;
}
