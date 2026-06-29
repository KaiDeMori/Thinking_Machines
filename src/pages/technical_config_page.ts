import type { Navigate, Route } from "../app_router";
import { verify_api_key_connection } from "../anthropic/anthropic_client_seam";
import { is_well_formed_anthropic_api_key } from "../anthropic/api_key_format";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { enter_app_when_preloaded, preload_bundled_fonts } from "../preload/asset_preloading";
import { read_stored_api_key, write_stored_api_key } from "../storage/technical_config_storage";
import { read_current_user } from "../storage/user_store";

// The technical-config page, deliberately minimal: one header, the key field, and a single Test
// button. The button stays disabled until the field holds a well-formed key (a first-pass guard
// against copy-paste accidents — the network test is the real check). A successful test saves the
// key and proceeds at once, with no second confirmation. Per-install and bring-your-own; it does
// not explain the idea (that is per-user onboarding). See planning/application_pages_and_navigation.md
// and planning/model_providers.md. Plain DOM, no framework (planning/technology.md).
export function render_technical_config_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const text = current_UI_strings();
  const onward_route = continue_route();
  // A returning user (one already exists) reached this page from configuration; they must be able to
  // leave without a successful live test, since being offline, Anthropic being down, or a
  // since-revoked key would otherwise strand them here. First-run (no user yet) omits this exit, so
  // the app cannot be left unconfigured.
  const is_returning_user = read_current_user() !== null;

  // Start preloading the bundled fonts the instant the first-run key page appears, so they are cached
  // by the time the key is accepted and the appearance step paints without a flash. A returning user
  // editing the key skips this — their app is already loaded.
  if (!is_returning_user) preload_bundled_fonts();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.technical_config.page_heading;

  const api_key_input = document.createElement("input");
  api_key_input.id = "anthropic_api_key_input";
  api_key_input.type = "password";
  api_key_input.size = 60;
  api_key_input.autocomplete = "off";
  api_key_input.placeholder = "sk-ant-api03-…";
  api_key_input.value = read_stored_api_key() ?? "";

  const test_button = document.createElement("button");
  test_button.type = "button";
  test_button.textContent = text.technical_config.test;
  // The single-line key field submits through this button via the app-wide keyboard handler
  // (Enter or Ctrl/Cmd+Enter). A disabled button ignores the submit, so the well-formed gate
  // covers the keyboard path too. See src/input_shortcuts.ts.
  test_button.dataset.submitShortcut = "";

  const outcome_line = document.createElement("p");

  // The Test button is live only while the field holds a well-formed key — caught before any
  // network call, so an obviously broken paste cannot even be tested.
  const refresh_test_enabled = () => {
    test_button.disabled = !is_well_formed_anthropic_api_key(api_key_input.value);
  };
  refresh_test_enabled();
  api_key_input.addEventListener("input", refresh_test_enabled);

  test_button.addEventListener("click", () => {
    void run_connection_test();
  });

  async function run_connection_test(): Promise<void> {
    const api_key_value = api_key_input.value.trim();
    if (!is_well_formed_anthropic_api_key(api_key_value)) return;

    test_button.disabled = true;
    outcome_line.textContent = text.technical_config.testing_connection;

    const outcome = await verify_api_key_connection(api_key_value);
    if (outcome.status === "connection_ok") {
      write_stored_api_key(api_key_value);
      // First run shows the brief preload screen only if the fonts are not cached yet; a returning
      // user editing the key goes straight back to configuration.
      if (is_returning_user) navigate(onward_route);
      else void enter_app_when_preloaded(navigate, onward_route);
      return;
    }

    outcome_line.textContent =
      outcome.status === "invalid_api_key"
        ? text.technical_config.invalid_key
        : text.technical_config.connection_failed(outcome.detail);
    refresh_test_enabled();
  }

  mount_point.append(page_heading, api_key_input, test_button, outcome_line);

  if (is_returning_user) {
    const back_button = document.createElement("button");
    back_button.type = "button";
    back_button.textContent = text.common.back_to_configuration;
    back_button.addEventListener("click", () => navigate(onward_route));
    mount_point.append(back_button);
  }
}

// First startup (no user yet) begins the new-user flow at the language choice; a returning user
// editing the key returns to the config hub.
function continue_route(): Route {
  return read_current_user() === null ? { name: "onboarding", step: "language" } : { name: "config_hub" };
}
