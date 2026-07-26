import type { Navigate, Route } from "../app_router";
import { verify_api_key_connection } from "../anthropic/anthropic_client_seam";
import { is_well_formed_anthropic_api_key } from "../anthropic/api_key_format";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { preload_then_enter } from "../preload/asset_preloading";
import { read_stored_api_key, write_stored_api_key } from "../storage/technical_config_storage";
import { read_current_user } from "../storage/user_store";

export function render_technical_config_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const text = current_UI_strings();
  const onward_route = continue_route();
  const is_returning_user = read_current_user() !== null;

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
  test_button.dataset.submitShortcut = "";

  const outcome_line = document.createElement("p");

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
      if (is_returning_user) navigate(onward_route);
      else void preload_then_enter(navigate, onward_route);
      return;
    }

    if (outcome.status === "models_missing") {
      const missing = outcome.missing_model_ids.join(", ");
      alert(
        `The API key works, but this account cannot use the configured models: ${missing}. ` +
          `Otis will not run until anthropic_models.ts points at models this account can access.`,
      );
      outcome_line.textContent = text.technical_config.connection_failed(
        `configured models unavailable: ${missing}`,
      );
      refresh_test_enabled();
      return;
    }

    if (outcome.status === "compaction_unsupported") {
      alert(
        `The API key works, but the configured otis_model does not support compaction ` +
          `(context_management.clear_tool_uses_20250919). Otis will not run until anthropic_models.ts ` +
          `points otis_model at a model that does.`,
      );
      outcome_line.textContent = text.technical_config.connection_failed(
        "configured otis_model does not support compaction",
      );
      refresh_test_enabled();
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

function continue_route(): Route {
  return read_current_user() === null ? { name: "onboarding", step: "language" } : { name: "config_hub" };
}
