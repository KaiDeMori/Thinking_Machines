import "./styles/theme_tokens.css";
import "./styles/app.css";
import "./styles/thinking_visuals.css";
import "./styles/visual_representation.css";

import { create_navigate } from "./app_router";
import { determine_initial_route } from "./initial_route";
import { install_submit_shortcuts } from "./input_shortcuts";
import { register_bundled_fonts } from "./fonts/bundled_fonts";
import { clear_onboarding_user_id } from "./storage/user_store";
import { install_conversation_dump_console_helper } from "./dev/conversation_dump_console_helper";
import { install_model_listing_console_helper } from "./dev/model_listing_console_helper";
import { install_notebook_dump_console_helper } from "./dev/notebook_dump_console_helper";
import { install_storage_reset_console_helper } from "./dev/storage_reset_console_helper";

install_submit_shortcuts();

// Register the self-hosted fonts with base-aware URLs (see src/fonts/bundled_fonts.ts).
register_bundled_fonts();

// A fresh app load is a fresh start for the new-user flow: drop this tab's pointer to any
// in-progress onboarding user, so an abandoned flow never resumes or leaks into this session. The
// half-made record it pointed at is harmless — it has no name, so it is never chosen and never
// listed (see planning/new_user_onboarding.md).
clear_onboarding_user_id();

const application_root = document.getElementById("app");
if (application_root) {
  const navigate = create_navigate(application_root);
  navigate(determine_initial_route());
}

install_storage_reset_console_helper();
install_notebook_dump_console_helper();
install_conversation_dump_console_helper();

if (import.meta.env.DEV) {
  install_model_listing_console_helper();
}
