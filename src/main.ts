import "./styles/theme_tokens.css";
import "./styles/app.css";
import "./pre_alpha_banner";
import "./styles/visual_representation.css";

import { register_API_key_refusal_handler } from "./anthropic/API_key_refusal";
import { create_navigate } from "./app_router";
import { show_release_dialog_once } from "./release_dialog";
import { determine_initial_route } from "./initial_route";
import { install_log_export_hotkey } from "./diagnostics/log_export_overlay";
import { install_otis_log_console_control } from "./diagnostics/otis_log";
import { install_uncaught_error_logging } from "./diagnostics/uncaught_error_logging";
import { install_submit_shortcuts } from "./input_shortcuts";
import { install_thinking_visual_hotkeys } from "./thinking_visuals/thinking_visual_hotkey_listener";
import { register_bundled_fonts } from "./fonts/bundled_fonts";
import { render_storage_failure_notice } from "./storage_failure_notice";
import { install_storage_failure_halt, storage_failure_notice_was_rendered } from "./storage_failure_halt";
import { install_database_upgrade_halt, database_upgrade_notice_was_rendered } from "./database_upgrade_halt";
import { install_native_fetch_pair_upgrade_handler } from "./storage/native_fetch_pair_upgrade";
import { install_stored_default_model_upgrade_handler } from "./storage/stored_default_model_upgrade";
import { pass_database_version_check } from "./database_version_check";
import { load_custom_styles } from "./thinking_visuals/custom_styles";
import { install_conversation_history_console_helper } from "./dev/conversation_history_console_helper";
import { install_meeting_dump_console_helper } from "./dev/meeting_dump_console_helper";
import { install_model_listing_console_helper } from "./dev/model_listing_console_helper";
import { install_notebook_dump_console_helper } from "./dev/notebook_dump_console_helper";
import { install_otis_console } from "./dev/otis_console";
import { install_cache_keep_warm } from "./otis/cache_keep_warm";
import { install_storage_reset_console_helper } from "./dev/storage_reset_console_helper";
import { install_usage_report_console_helper } from "./dev/usage_report_console_helper";
import { install_keep_warm_console_helper } from "./dev/keep_warm_console_helper";
import { become_the_one_tab } from "./one_tab_lock";
import { install_pagemark_tab_host } from "./pagemark_tab/pagemark_tab_host";
import { install_pagemark_console_helper } from "./dev/pagemark_console_helper";

const application_root = document.getElementById("app");

// The first tab runs Otis. Any other tab shows its sentence in the mount point and does not get past this line.
await become_the_one_tab(application_root);

install_otis_console();
install_cache_keep_warm();
install_otis_log_console_control();
install_uncaught_error_logging();

install_submit_shortcuts();
install_log_export_hotkey();
install_thinking_visual_hotkeys();

register_bundled_fonts();

if (application_root) {
  install_storage_failure_halt(application_root);
  install_database_upgrade_halt(application_root);
}

// Before the first open of the personal data database, whose version-change step runs the upgrade handlers registered by then.
install_native_fetch_pair_upgrade_handler();
install_stored_default_model_upgrade_handler();

try {
  if (application_root) {
    // Before anything opens the personal data database: a stored version below this build's waits for the update notice, whose button makes the Backup and then opens the database at the version of this build.
    await pass_database_version_check(application_root);

    void load_custom_styles();

    const navigate = create_navigate(application_root);
    register_API_key_refusal_handler(() => navigate({ name: "technical_config" }));
    install_pagemark_tab_host(navigate);
    const initial_route = await determine_initial_route();
    // A halt notice that replaced the mount point while the entry was decided stays on the screen.
    if (!storage_failure_notice_was_rendered() && !database_upgrade_notice_was_rendered()) {
      navigate(initial_route);
      show_release_dialog_once();
    }
  }
} catch (caught_error) {
  console.error(caught_error);
  if (application_root && !storage_failure_notice_was_rendered() && !database_upgrade_notice_was_rendered()) {
    render_storage_failure_notice(
      application_root,
      caught_error instanceof Error ? caught_error.message : String(caught_error),
    );
  }
}

install_storage_reset_console_helper();
install_notebook_dump_console_helper();
install_meeting_dump_console_helper();

if (import.meta.env.DEV) {
  install_model_listing_console_helper();
  install_usage_report_console_helper();
  install_keep_warm_console_helper();
  install_conversation_history_console_helper();
  install_pagemark_console_helper();
}
