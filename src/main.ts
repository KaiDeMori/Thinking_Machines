import { install_model_listing_console_helper } from "./dev/model_listing_console_helper";
import { render_session_page } from "./pages/session_page";
import { render_technical_config_page } from "./pages/technical_config_page";
import { read_stored_api_key } from "./storage/technical_config_storage";

// Entry point and the minimal router for the walking skeleton: an unconfigured app lands on
// the technical-config page; once a working key is stored, the session page is the home
// screen, with a Configuration button to return. Real page routing arrives with the
// experience layer (see planning/application_pages_and_navigation.md, M6).
function render_current_page(application_root: HTMLElement): void {
  const return_to_router = () => render_current_page(application_root);
  if (read_stored_api_key() === null) {
    render_technical_config_page(application_root, return_to_router);
  } else {
    render_session_page(application_root, () =>
      render_technical_config_page(application_root, return_to_router),
    );
  }
}

const application_root = document.getElementById("app");
if (application_root) {
  render_current_page(application_root);
}

// Dev-only: expose list_anthropic_models() in the browser console (see the dev helper).
if (import.meta.env.DEV) {
  install_model_listing_console_helper();
}
