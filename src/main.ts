import "./styles/theme_tokens.css";
import "./styles/app.css";
import "./styles/thinking_visuals.css";
import "./styles/visual_representation.css";

import { create_navigate } from "./app_router";
import { determine_initial_route } from "./initial_route";
import { install_submit_shortcuts } from "./input_shortcuts";
import { install_model_listing_console_helper } from "./dev/model_listing_console_helper";
import { install_storage_reset_console_helper } from "./dev/storage_reset_console_helper";

install_submit_shortcuts();

const application_root = document.getElementById("app");
if (application_root) {
  const navigate = create_navigate(application_root);
  navigate(determine_initial_route());
}

// Dev-only: expose list_anthropic_models() in the browser console (see the dev helper).
if (import.meta.env.DEV) {
  install_model_listing_console_helper();
  install_storage_reset_console_helper();
}
