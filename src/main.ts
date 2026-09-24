import "./styles/theme_tokens.css";
import "./styles/app.css";
import "./styles/visual_representation.css";

import { create_navigate } from "./app_router";
import { determine_initial_route } from "./initial_route";
import { install_log_export_hotkey } from "./diagnostics/log_export_overlay";
import { install_otis_log_console_control } from "./diagnostics/otis_log";
import { install_uncaught_error_logging } from "./diagnostics/uncaught_error_logging";
import { install_submit_shortcuts } from "./input_shortcuts";
import { install_model_selection_hotkey } from "./model_selection_hotkey";
import { install_thinking_visual_hotkeys } from "./thinking_visuals/thinking_visual_hotkey_listener";
import { register_bundled_fonts } from "./fonts/bundled_fonts";
import {
  assert_user_records_readable,
  clear_onboarding_user_id,
} from "./storage/user_store";
import { render_storage_failure_notice } from "./storage_failure_notice";
import { install_storage_failure_halt, storage_failure_notice_was_rendered } from "./storage_failure_halt";
import { install_database_upgrade_halt, database_upgrade_notice_was_rendered } from "./database_upgrade_halt";
import { load_custom_styles_for_current_user } from "./thinking_visuals/custom_styles";
import { install_conversation_history_console_helper } from "./dev/conversation_history_console_helper";
import { install_meeting_dump_console_helper } from "./dev/meeting_dump_console_helper";
import { install_model_listing_console_helper } from "./dev/model_listing_console_helper";
import { install_notebook_dump_console_helper } from "./dev/notebook_dump_console_helper";
import { install_otis_console } from "./dev/otis_console";
import { install_storage_reset_console_helper } from "./dev/storage_reset_console_helper";
import { install_usage_report_console_helper } from "./dev/usage_report_console_helper";

install_otis_console();
install_otis_log_console_control();
install_uncaught_error_logging();

install_submit_shortcuts();
install_log_export_hotkey();
install_model_selection_hotkey();
install_thinking_visual_hotkeys();

register_bundled_fonts();

const application_root = document.getElementById("app");

if (application_root) {
  install_storage_failure_halt(application_root);
  install_database_upgrade_halt(application_root);
}

try {
  // Read the user records before anything else, so an unreadable store stops the application here rather than at a later write that would rewrite it.
  assert_user_records_readable();

  clear_onboarding_user_id();

  void load_custom_styles_for_current_user();

  if (application_root) {
    const navigate = create_navigate(application_root);
    navigate(determine_initial_route());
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
  install_conversation_history_console_helper();
}
