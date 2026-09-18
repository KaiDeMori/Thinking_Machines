import type { Navigate } from "../app_router";
import { verify_api_key_connection } from "../anthropic/anthropic_client_seam";
import { is_well_formed_anthropic_api_key } from "../anthropic/api_key_format";
import { build_restore_backup_control } from "../backup/restore_backup_control";
import { determine_initial_route } from "../initial_route";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { preload_then_enter } from "../preload/asset_preloading";
import {
  read_cache_enabled,
  read_cache_TTL,
  read_stored_api_key,
  write_cache_enabled,
  write_cache_TTL,
  write_stored_api_key,
  type Cache_TTL,
} from "../storage/technical_config_storage";
import { read_current_user } from "../storage/user_store";

type Cache_selection = "no_caching" | Cache_TTL;

function current_cache_selection(): Cache_selection {
  return read_cache_enabled() ? read_cache_TTL() : "no_caching";
}

function apply_cache_selection(selection: Cache_selection): void {
  if (selection === "no_caching") {
    write_cache_enabled(false);
    return;
  }
  write_cache_enabled(true);
  write_cache_TTL(selection);
}

export function render_technical_config_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const text = current_UI_strings();
  // No stored key means this install has not been through its first startup: the fonts are cold and there is no page to return to. That holds on a fresh install and after a backup is restored into one.
  const is_first_startup = read_stored_api_key() === null;
  const has_current_user = read_current_user() !== null;

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.config_hub.technical_config;

  const api_key_heading = document.createElement("h2");
  api_key_heading.textContent = text.technical_config.api_key_heading;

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

  const caching_heading = document.createElement("h2");
  caching_heading.textContent = text.technical_config.caching_heading;

  const cache_label = document.createElement("label");
  cache_label.textContent = text.technical_config.cache_label;

  const cache_select = document.createElement("select");
  cache_select.id = "cache_config_select";
  const cache_options: { value: Cache_selection; label: string }[] = [
    { value: "5m", label: text.technical_config.cache_option_5m },
    { value: "1h", label: text.technical_config.cache_option_1h },
    { value: "no_caching", label: text.technical_config.cache_option_no_caching },
  ];
  for (const cache_option of cache_options) {
    const option_element = document.createElement("option");
    option_element.value = cache_option.value;
    option_element.textContent = cache_option.label;
    cache_select.append(option_element);
  }
  cache_select.value = current_cache_selection();
  cache_label.append(cache_select);
  cache_select.addEventListener("change", () => {
    apply_cache_selection(cache_select.value as Cache_selection);
  });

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
      if (is_first_startup) void preload_then_enter(navigate, determine_initial_route());
      else navigate({ name: "config_hub" });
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

    outcome_line.textContent =
      outcome.status === "invalid_api_key"
        ? text.technical_config.invalid_key
        : text.technical_config.connection_failed(outcome.detail);
    refresh_test_enabled();
  }

  mount_point.append(
    page_heading,
    api_key_heading,
    api_key_input,
    test_button,
    outcome_line,
    caching_heading,
    cache_label,
  );

  // A fresh install has nothing to overwrite and no other way to reach a restore; once a user exists, the backup page under Configuration takes over.
  if (!has_current_user) {
    const restore_heading = document.createElement("h2");
    restore_heading.textContent = text.technical_config.restore_backup_heading;
    mount_point.append(restore_heading, build_restore_backup_control());
  }
}
