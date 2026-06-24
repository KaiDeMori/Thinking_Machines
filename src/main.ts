import { install_model_listing_console_helper } from "./dev/model_listing_console_helper";
import { render_conversation_page } from "./pages/conversation_page";
import { render_topic_start_page } from "./pages/topic_start_page";
import { render_technical_config_page } from "./pages/technical_config_page";
import { read_stored_api_key } from "./storage/technical_config_storage";
import { has_any_turns } from "./storage/topic_turn_store";

// Entry point and minimal router. Routes to: technical-config (no key stored), Topic Start
// (key present, no active Topic), or Conversation (key present, active Topic exists). Real
// page routing with a full nav stack arrives with the experience layer
// (see planning/application_pages_and_navigation.md, M6).
async function initialize_app(application_root: HTMLElement): Promise<void> {
  const navigate_to_config = () =>
    render_technical_config_page(application_root, () => void initialize_app(application_root));

  const navigate_to_conversation = () =>
    render_conversation_page(application_root, navigate_to_config);

  if (read_stored_api_key() === null) {
    navigate_to_config();
    return;
  }

  const active_topic = await has_any_turns();
  if (active_topic) {
    navigate_to_conversation();
  } else {
    render_topic_start_page(application_root, navigate_to_config, navigate_to_conversation);
  }
}

const application_root = document.getElementById("app");
if (application_root) {
  void initialize_app(application_root);
}

// Dev-only: expose list_anthropic_models() in the browser console (see the dev helper).
if (import.meta.env.DEV) {
  install_model_listing_console_helper();
}
