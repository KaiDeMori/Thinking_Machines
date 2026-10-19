// The rules of the field stand in the technical configuration's stylesheet.
import "../styles/technical_config_page.css";

import { verify_api_key_connection } from "../anthropic/anthropic_client_seam";
import {
  check_API_key_input,
  is_well_formed_anthropic_api_key,
  type API_key_check,
} from "../anthropic/api_key_format";
import { current_UI_strings } from "../localisation/current_UI_strings";
import {
  read_API_key_removal_flag,
  read_stored_api_key,
  write_stored_api_key,
} from "../storage/technical_config_storage";

export interface API_key_field {
  input: HTMLTextAreaElement;
  test_button: HTMLButtonElement;
  outcome_line: HTMLParagraphElement;
}

/**
 * The API key field and its connection test, one control shared by the technical configuration and the API key page: the field, its Test button, and the line beneath them, which shows the field's check, the removal notice while the field is empty after a confirmed-invalid API key was removed, and the outcome of the test.
 * A test that passes stores the API key and calls on_API_key_stored, through which the page moves on. The elements come back unwrapped, so each page places them in its own flow.
 */
export function create_API_key_field(on_API_key_stored: () => void): API_key_field {
  const text = current_UI_strings();

  const input = document.createElement("textarea");
  input.id = "anthropic_api_key_input";
  input.className = "api-key-input";
  input.rows = 3;
  input.cols = 38;
  input.maxLength = 120;
  input.wrap = "soft";
  input.spellcheck = false;
  input.autocomplete = "off";
  input.placeholder = "sk-ant-…";
  input.dataset.singleLine = "";
  input.value = read_stored_api_key() ?? "";

  const test_button = document.createElement("button");
  test_button.type = "button";
  test_button.textContent = text.technical_config.test;
  test_button.dataset.submitShortcut = "";

  const outcome_line = document.createElement("p");

  const refresh_test_enabled = () => {
    test_button.disabled = !is_well_formed_anthropic_api_key(input.value);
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
    const check = check_API_key_input(input.value);
    const check_message = check_message_for(check);
    input.classList.toggle("shows-check-message", check_message !== null);
    const removal_notice =
      check === "empty" && read_API_key_removal_flag() ? text.technical_config.API_key_removal_notice : "";
    outcome_line.textContent = check_message ?? removal_notice;
  };

  const remove_line_breaks = () => {
    const value = input.value;
    if (!/[\r\n]/.test(value)) return;
    const caret = input.selectionStart;
    const line_breaks_before_caret = (value.slice(0, caret).match(/[\r\n]/g) ?? []).length;
    input.value = value.replace(/[\r\n]/g, "");
    input.selectionStart = input.selectionEnd = caret - line_breaks_before_caret;
  };

  refresh_test_enabled();
  show_input_check();
  input.addEventListener("input", () => {
    remove_line_breaks();
    refresh_test_enabled();
    show_input_check();
  });

  test_button.addEventListener("click", () => {
    void run_connection_test();
  });

  async function run_connection_test(): Promise<void> {
    const API_key_value = input.value.trim();
    if (!is_well_formed_anthropic_api_key(API_key_value)) return;

    test_button.disabled = true;
    outcome_line.textContent = text.technical_config.testing_connection;

    const outcome = await verify_api_key_connection(API_key_value);
    if (outcome.status === "connection_ok") {
      write_stored_api_key(API_key_value);
      on_API_key_stored();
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

  return { input, test_button, outcome_line };
}
