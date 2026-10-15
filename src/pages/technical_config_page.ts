import "../styles/technical_config_page.css";

import type { Navigate } from "../app_router";
import { verify_api_key_connection } from "../anthropic/anthropic_client_seam";
import {
  check_API_key_input,
  is_well_formed_anthropic_api_key,
  type API_key_check,
} from "../anthropic/api_key_format";
import {
  selectable_otis_model_ids,
  selectable_reasoning_efforts,
  type Online_model_id,
  type Otis_reasoning_effort,
} from "../anthropic/anthropic_models";
import { build_restore_backup_control } from "../backup/restore_backup_control";
import { is_any_personal_data_stored } from "../backup/personal_data_check";
import { determine_initial_route } from "../initial_route";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { model_selection_section_id } from "../model_selection_hotkey";
import { otis_client_version_VQXZKJ } from "../otis_version/otis_client_version";
import { preload_then_enter } from "../preload/asset_preloading";
import {
  read_cache_enabled,
  read_cache_TTL,
  read_API_key_removal_flag,
  read_model_selection_revealed,
  read_selected_otis_model,
  read_selected_reasoning_effort,
  read_stored_api_key,
  write_cache_enabled,
  write_cache_TTL,
  write_selected_otis_model,
  write_selected_reasoning_effort,
  write_stored_api_key,
  type Cache_TTL,
} from "../storage/technical_config_storage";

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
  void render_technical_config(mount_point, navigate);
}

async function render_technical_config(mount_point: HTMLElement, navigate: Navigate): Promise<void> {
  const text = current_UI_strings();
  // No stored key means this install has not been through its first startup: the fonts are cold and there is no page to return to. That holds on a fresh install and after a backup is restored into one.
  const is_first_startup = read_stored_api_key() === null;

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.config_hub.technical_config;

  const api_key_heading = document.createElement("h2");
  api_key_heading.textContent = text.technical_config.api_key_heading;

  const api_key_input = document.createElement("textarea");
  api_key_input.id = "anthropic_api_key_input";
  api_key_input.className = "api-key-input";
  api_key_input.rows = 3;
  api_key_input.cols = 38;
  api_key_input.maxLength = 120;
  api_key_input.wrap = "soft";
  api_key_input.spellcheck = false;
  api_key_input.autocomplete = "off";
  api_key_input.placeholder = "sk-ant-…";
  api_key_input.dataset.singleLine = "";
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

  const model_section = document.createElement("section");
  model_section.id = model_selection_section_id;
  model_section.hidden = !read_model_selection_revealed();

  const model_heading = document.createElement("h2");
  model_heading.textContent = text.technical_config.model_heading;

  const model_label = document.createElement("label");
  model_label.textContent = text.technical_config.model_label;

  const otis_model_select = document.createElement("select");
  otis_model_select.id = "otis_model_select";
  for (const model_id of selectable_otis_model_ids) {
    const option_element = document.createElement("option");
    option_element.value = model_id;
    option_element.textContent = model_id;
    otis_model_select.append(option_element);
  }
  otis_model_select.value = read_selected_otis_model();
  model_label.append(otis_model_select);
  otis_model_select.addEventListener("change", () => {
    write_selected_otis_model(otis_model_select.value as Online_model_id);
  });

  const effort_label = document.createElement("label");
  effort_label.textContent = text.technical_config.effort_label;

  const reasoning_effort_select = document.createElement("select");
  reasoning_effort_select.id = "reasoning_effort_select";
  for (const effort of selectable_reasoning_efforts) {
    const option_element = document.createElement("option");
    option_element.value = effort;
    option_element.textContent = effort;
    reasoning_effort_select.append(option_element);
  }
  reasoning_effort_select.value = read_selected_reasoning_effort();
  effort_label.append(reasoning_effort_select);
  reasoning_effort_select.addEventListener("change", () => {
    write_selected_reasoning_effort(reasoning_effort_select.value as Otis_reasoning_effort);
  });

  model_section.append(model_heading, model_label, effort_label);

  const client_version_line = document.createElement("p");
  client_version_line.className = "client-version-line";
  client_version_line.textContent = text.technical_config.client_version_line(otis_client_version_VQXZKJ);

  const refresh_test_enabled = () => {
    test_button.disabled = !is_well_formed_anthropic_api_key(api_key_input.value);
  };

  const check_message_for = (check: API_key_check): string | null => {
    switch (check) {
      case "OpenAI_API_key":
        return text.technical_config.check_message_OpenAI_API_key;
      case "not_Anthropic_API_key":
        return text.technical_config.check_message_not_Anthropic_API_key;
      default:
        return null;
    }
  };

  const show_input_check = () => {
    const check = check_API_key_input(api_key_input.value);
    const check_message = check_message_for(check);
    api_key_input.classList.toggle("shows-check-message", check_message !== null);
    const removal_notice =
      check === "empty" && read_API_key_removal_flag() ? text.technical_config.API_key_removal_notice : "";
    outcome_line.textContent = check_message ?? removal_notice;
  };

  const remove_line_breaks = () => {
    const value = api_key_input.value;
    if (!/[\r\n]/.test(value)) return;
    const caret = api_key_input.selectionStart;
    const line_breaks_before_caret = (value.slice(0, caret).match(/[\r\n]/g) ?? []).length;
    api_key_input.value = value.replace(/[\r\n]/g, "");
    api_key_input.selectionStart = api_key_input.selectionEnd = caret - line_breaks_before_caret;
  };

  refresh_test_enabled();
  show_input_check();
  api_key_input.addEventListener("input", () => {
    remove_line_breaks();
    refresh_test_enabled();
    show_input_check();
  });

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
          `Otis will not run on this key until the selection points at models this account can access.`,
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

  // Nothing is appended before the personal data check answers, so the page appears at once. A navigation or a halt notice that replaces the mount point in the meantime removes the marker, and the page then appends nothing.
  const pending_marker = document.createComment("technical_config");
  mount_point.append(pending_marker);

  // The restore is offered while no personal data is stored: such an install holds nothing of the person's that a restore would replace. The settings of this page are not personal data, because they are set again in a few clicks.
  let offers_restore = false;
  try {
    offers_restore = !(await is_any_personal_data_stored());
  } catch {
    // A check that failed has not shown that no personal data is stored, so the page shows without the restore offer. The check has logged the failure.
  }
  if (!pending_marker.isConnected) return;
  pending_marker.remove();

  mount_point.append(
    page_heading,
    api_key_heading,
    api_key_input,
    test_button,
    outcome_line,
    caching_heading,
    cache_label,
    model_section,
  );

  if (offers_restore) {
    const restore_heading = document.createElement("h2");
    restore_heading.textContent = text.technical_config.restore_backup_heading;
    mount_point.append(restore_heading, build_restore_backup_control());
  }

  // The client version line closes the page, so it stays the last line whether or not the restore offer is shown.
  mount_point.append(client_version_line);

  // Focused here rather than through the autofocus attribute, which reaches only the first autofocus element of a document load.
  api_key_input.focus();
}
