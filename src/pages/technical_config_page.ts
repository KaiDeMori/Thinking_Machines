import "../styles/technical_config_page.css";

import type { Navigate } from "../app_router";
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
import { otis_client_version_VQXZKJ } from "../otis_version/otis_client_version";
import { preload_then_enter } from "../preload/asset_preloading";
import {
  read_cache_selection,
  read_default_conversation_settings,
  read_stored_api_key,
  write_cache_selection,
  write_default_otis_model,
  write_default_reasoning_effort,
  type Cache_selection,
} from "../storage/technical_config_storage";
import { create_dropdown } from "../ui/dropdown";
import { create_API_key_field } from "./API_key_field";
import { create_OpenAI_API_key_field } from "./OpenAI_API_key_field";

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

  const { input: api_key_input, test_button, outcome_line } = create_API_key_field(() => {
    if (is_first_startup) void enter_at_initial_route(navigate, page_heading);
    else navigate({ name: "config_hub" });
  });

  // The optional OpenAI key, for reading aloud, last on the page behind a divider. Its section is its own element, so Enter in its field reaches its own Test button and not the Anthropic one above.
  const provider_divider = document.createElement("hr");
  provider_divider.className = "provider-divider";
  const OpenAI_section = document.createElement("section");
  OpenAI_section.id = "openai_api_key_section";
  const OpenAI_heading = document.createElement("h2");
  OpenAI_heading.textContent = text.technical_config.OpenAI_API_key_heading;
  const OpenAI_field = create_OpenAI_API_key_field();
  OpenAI_section.append(OpenAI_heading, OpenAI_field.input, OpenAI_field.test_button, OpenAI_field.outcome_line);

  // The caching setting, an expert element: its third option, no caching, makes every send cost more.
  const caching_heading = document.createElement("h2");
  caching_heading.className = "expert";
  caching_heading.textContent = text.technical_config.caching_heading;

  const cache_label = document.createElement("label");
  cache_label.className = "expert";
  cache_label.textContent = text.technical_config.cache_label;

  const cache_entries = [
    { value: "5m", label: text.technical_config.cache_option_5m },
    { value: "1h", label: text.technical_config.cache_option_1h },
    { value: "no_caching", label: text.technical_config.cache_option_no_caching },
  ];
  const cache_dropdown = create_dropdown({
    title: text.technical_config.cache_label,
    on_select: (value) => {
      write_cache_selection(value as Cache_selection);
      cache_dropdown.render(cache_entries, value);
    },
  });
  cache_dropdown.element.id = "cache_config_select";
  cache_dropdown.render(cache_entries, read_cache_selection());
  cache_label.append(cache_dropdown.element);

  // The default conversation settings, an expert section: what a new conversation starts with.
  const model_section = document.createElement("section");
  model_section.id = "default_conversation_settings_section";
  model_section.className = "expert";
  const default_settings = read_default_conversation_settings();

  const model_heading = document.createElement("h2");
  model_heading.textContent = text.technical_config.model_heading;

  const model_label = document.createElement("label");
  model_label.textContent = text.technical_config.model_label;

  // The model by its id: this page is where the id matters, as the thing that goes on the wire; the conversation shows the name.
  const model_entries = selectable_otis_model_ids.map((model_id) => ({ value: model_id, label: model_id }));
  const model_dropdown = create_dropdown({
    title: text.technical_config.model_label,
    on_select: (value) => {
      write_default_otis_model(value as Online_model_id);
      model_dropdown.render(model_entries, value);
    },
  });
  model_dropdown.element.id = "otis_model_select";
  model_dropdown.render(model_entries, default_settings.model);
  model_label.append(model_dropdown.element);

  const effort_label = document.createElement("label");
  effort_label.textContent = text.technical_config.effort_label;

  // Highest first, so the list reads the way the words do: max at the top, low at the bottom.
  const effort_entries = [...selectable_reasoning_efforts].reverse().map((effort) => ({ value: effort, label: effort }));
  const effort_dropdown = create_dropdown({
    title: text.technical_config.effort_label,
    on_select: (value) => {
      write_default_reasoning_effort(value as Otis_reasoning_effort);
      effort_dropdown.render(effort_entries, value);
    },
  });
  effort_dropdown.element.id = "reasoning_effort_select";
  effort_dropdown.render(effort_entries, default_settings.reasoning_effort);
  effort_label.append(effort_dropdown.element);

  model_section.append(model_heading, model_label, effort_label);

  const client_version_line = document.createElement("p");
  client_version_line.className = "client-version-line";
  client_version_line.textContent = text.technical_config.client_version_line(otis_client_version_VQXZKJ);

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
    provider_divider,
    OpenAI_section,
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

// The initial route is decided before the preload starts, and the preload leads to it.
async function enter_at_initial_route(navigate: Navigate, page_element: HTMLElement): Promise<void> {
  const initial_route = await determine_initial_route();
  // A halt notice that replaced the page while the route was decided stays on the screen: the page is detached from the document and does not move on.
  if (!page_element.isConnected) return;
  await preload_then_enter(navigate, initial_route);
}
