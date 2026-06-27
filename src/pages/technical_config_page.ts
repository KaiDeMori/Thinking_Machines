import type { Navigate, Route } from "../app_router";
import { verify_api_key_connection } from "../anthropic/anthropic_client_seam";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { read_stored_api_key, write_stored_api_key } from "../storage/technical_config_storage";
import { read_current_user } from "../storage/user_store";

// The technical-config page: collect the Anthropic API key, test the connection via the
// verified direct call, and persist the key on success. Per-install and purely technical —
// it does not explain the idea (that is per-user onboarding). See
// planning/application_pages_and_navigation.md and planning/model_providers.md.
//
// Plain DOM, no framework (planning/technology.md). After a working key is stored, continue
// chains into creating the first user (first startup) or back to the config hub (returning).
export function render_technical_config_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.technical_config.page_heading;

  const explanation = document.createElement("p");
  explanation.textContent = text.technical_config.explanation;

  const api_key_label = document.createElement("label");
  api_key_label.htmlFor = "anthropic_api_key_input";
  api_key_label.textContent = text.technical_config.api_key_label;

  const api_key_input = document.createElement("input");
  api_key_input.id = "anthropic_api_key_input";
  api_key_input.type = "password";
  api_key_input.size = 60;
  api_key_input.autocomplete = "off";
  api_key_input.placeholder = "sk-ant-...";
  api_key_input.value = read_stored_api_key() ?? "";

  const test_connection_button = document.createElement("button");
  test_connection_button.type = "button";
  test_connection_button.textContent = text.technical_config.test_connection;
  // The single-line key field submits through this button via the app-wide keyboard handler
  // (Enter or Ctrl/Cmd+Enter). See src/input_shortcuts.ts.
  test_connection_button.dataset.submitShortcut = "";

  // role=status lets assistive tech announce the outcome as it changes.
  const outcome_line = document.createElement("p");
  outcome_line.setAttribute("role", "status");

  // Shown only once a working key is stored, so a first-run user cannot continue past an
  // unconfigured app, while a returning user can leave the page without re-testing.
  const continue_button = document.createElement("button");
  continue_button.type = "button";
  continue_button.textContent = text.common.continue;
  continue_button.hidden = read_stored_api_key() === null;
  continue_button.addEventListener("click", () => navigate(continue_route()));

  test_connection_button.addEventListener("click", () => {
    void run_connection_test(api_key_input, test_connection_button, outcome_line, continue_button);
  });

  mount_point.append(
    page_heading,
    explanation,
    api_key_label,
    document.createElement("br"),
    api_key_input,
    test_connection_button,
    outcome_line,
    continue_button,
  );
}

// First startup (no user yet) chains into creating the first user; a returning user editing
// the key returns to the config hub.
function continue_route(): Route {
  return read_current_user() === null ? { name: "create_user" } : { name: "config_hub" };
}

async function run_connection_test(
  api_key_input: HTMLInputElement,
  test_connection_button: HTMLButtonElement,
  outcome_line: HTMLParagraphElement,
  continue_button: HTMLButtonElement,
): Promise<void> {
  const text = current_UI_strings();
  const api_key_value = api_key_input.value.trim();
  if (!api_key_value) {
    outcome_line.textContent = text.technical_config.paste_key_first;
    return;
  }

  test_connection_button.disabled = true;
  outcome_line.textContent = text.technical_config.testing_connection;

  try {
    const outcome = await verify_api_key_connection(api_key_value);

    if (outcome.status === "connection_ok") {
      write_stored_api_key(api_key_value);
      outcome_line.textContent = text.technical_config.connection_ok(outcome.reply_text);
      continue_button.hidden = false;
    } else if (outcome.status === "invalid_api_key") {
      outcome_line.textContent = text.technical_config.invalid_key;
    } else {
      outcome_line.textContent = text.technical_config.connection_failed(outcome.detail);
    }
  } finally {
    test_connection_button.disabled = false;
  }
}
