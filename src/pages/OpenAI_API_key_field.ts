import { current_UI_strings } from "../localisation/current_UI_strings";
import {
  check_OpenAI_API_key_input,
  is_well_formed_OpenAI_API_key,
  type OpenAI_API_key_check,
} from "../openai/openai_api_key_format";
import { verify_OpenAI_API_key_connection } from "../openai/openai_client_seam";
import {
  clear_stored_OpenAI_API_key,
  read_stored_OpenAI_API_key,
  write_stored_OpenAI_API_key,
} from "../storage/technical_config_storage";

export interface OpenAI_API_key_field {
  input: HTMLTextAreaElement;
  test_button: HTMLButtonElement;
  outcome_line: HTMLParagraphElement;
}

/**
 * The OpenAI API key field and its connection test, on the technical configuration page alone. The key is
 * optional, so the page stays where it is: a test that passes stores the key and says so beneath the field,
 * and a field emptied and left commits as the key's removal, without a test. The line beneath shows the
 * field's check and the outcome of the test.
 */
export function create_OpenAI_API_key_field(): OpenAI_API_key_field {
  const text = current_UI_strings();

  const input = document.createElement("textarea");
  input.id = "openai_api_key_input";
  input.className = "api-key-input";
  input.rows = 3;
  input.cols = 38;
  input.maxLength = 200;
  input.wrap = "soft";
  input.spellcheck = false;
  input.autocomplete = "off";
  input.placeholder = "sk-…";
  input.dataset.singleLine = "";
  input.value = read_stored_OpenAI_API_key() ?? "";

  const test_button = document.createElement("button");
  test_button.type = "button";
  test_button.textContent = text.technical_config.test;
  test_button.dataset.submitShortcut = "";

  const outcome_line = document.createElement("p");

  const refresh_test_enabled = () => {
    test_button.disabled = !is_well_formed_OpenAI_API_key(input.value);
  };

  const check_message_for = (check: OpenAI_API_key_check): string | null => {
    switch (check) {
      case "Anthropic_API_key":
        return text.technical_config.check_message_Anthropic_API_key;
      case "not_OpenAI_API_key":
        return text.technical_config.check_message_not_OpenAI_API_key;
      default:
        return null;
    }
  };

  const show_input_check = () => {
    const check_message = check_message_for(check_OpenAI_API_key_input(input.value));
    input.classList.toggle("shows-check-message", check_message !== null);
    outcome_line.textContent = check_message ?? "";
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
  input.addEventListener("input", () => {
    remove_line_breaks();
    refresh_test_enabled();
    show_input_check();
  });

  // The field is committed when it is left: emptied, it removes the stored key, and nothing else about the key changes without a test.
  input.addEventListener("change", () => {
    if (input.value.trim() !== "" || read_stored_OpenAI_API_key() === null) return;
    clear_stored_OpenAI_API_key();
    outcome_line.textContent = text.technical_config.OpenAI_API_key_removed;
  });

  test_button.addEventListener("click", () => {
    void run_connection_test();
  });

  async function run_connection_test(): Promise<void> {
    const API_key_value = input.value.trim();
    if (!is_well_formed_OpenAI_API_key(API_key_value)) return;

    test_button.disabled = true;
    outcome_line.textContent = text.technical_config.OpenAI_testing_connection;

    const outcome = await verify_OpenAI_API_key_connection(API_key_value);
    if (outcome.status === "connection_ok") {
      write_stored_OpenAI_API_key(API_key_value);
      outcome_line.textContent = text.technical_config.OpenAI_API_key_stored;
    } else {
      outcome_line.textContent =
        outcome.status === "invalid_api_key"
          ? text.technical_config.OpenAI_invalid_key
          : text.technical_config.connection_failed(outcome.detail);
    }
    refresh_test_enabled();
  }

  return { input, test_button, outcome_line };
}
