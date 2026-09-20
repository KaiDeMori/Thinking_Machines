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
import { register_bundled_fonts } from "./fonts/bundled_fonts";
import { clear_onboarding_user_id, delete_unnamed_user_records } from "./storage/user_store";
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

register_bundled_fonts();

clear_onboarding_user_id();
delete_unnamed_user_records();

void load_custom_styles_for_current_user();

const application_root = document.getElementById("app");
if (application_root) {
  const navigate = create_navigate(application_root);
  navigate(determine_initial_route());
}

install_storage_reset_console_helper();
install_notebook_dump_console_helper();
install_meeting_dump_console_helper();

if (import.meta.env.DEV) {
  install_model_listing_console_helper();
  install_usage_report_console_helper();
  install_conversation_history_console_helper();
}
