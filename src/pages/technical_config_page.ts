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
import { model_selection_section_id } from "../model_selection_hotkey";
import { otis_client_version_VQXZKJ } from "../otis_version/otis_client_version";
import { preload_then_enter } from "../preload/asset_preloading";
import {
  read_cache_enabled,
  read_cache_TTL,
  read_model_selection_revealed,
  read_selected_otis_model,
  read_selected_reasoning_effort,
  read_stored_api_key,
  write_cache_enabled,
  write_cache_TTL,
  write_selected_otis_model,
  write_selected_reasoning_effort,
  type Cache_TTL,
} from "../storage/technical_config_storage";
import { create_API_key_field } from "./API_key_field";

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

  const { input: api_key_input, test_button, outcome_line } = create_API_key_field(() => {
    if (is_first_startup) void enter_at_initial_route(navigate, page_heading);
    else navigate({ name: "config_hub" });
  });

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

// The initial route is decided before the preload starts, and the preload leads to it.
async function enter_at_initial_route(navigate: Navigate, page_element: HTMLElement): Promise<void> {
  const initial_route = await determine_initial_route();
  // A halt notice that replaced the page while the route was decided stays on the screen: the page is detached from the document and does not move on.
  if (!page_element.isConnected) return;
  await preload_then_enter(navigate, initial_route);
}
