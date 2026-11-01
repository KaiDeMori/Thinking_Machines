import "../styles/config_hub.css";
import type { Navigate } from "../app_router";
import { open_log_export_overlay } from "../diagnostics/log_export_overlay";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { read_expert } from "../storage/preference_store";
import { toggle_expert } from "../ui/expert";
import { open_pagemark_tab } from "../pagemark_tab/pagemark_tab_host";

// The expert switch: while expert is off, the button opens a dialog with one sentence and two
// buttons, and confirming turns expert on; while it is on, the button turns it off. Either way the
// hub renders again, so the button's label follows the preference.
// The dialog box keeps the browser's default look: for that one question, the person is asked by
// the machine, not by Otis.
function build_expert_switch(navigate: Navigate): HTMLElement[] {
  const text = current_UI_strings();

  const expert_button = document.createElement("button");
  expert_button.type = "button";
  expert_button.textContent = read_expert() ? text.config_hub.expert_off : text.config_hub.expert_on;

  const dialog = document.createElement("dialog");
  dialog.className = "expert-dialog";

  const sentence = document.createElement("p");
  sentence.textContent = text.expert.sentence;

  const actions = document.createElement("form");
  actions.method = "dialog";
  const cancel_button = document.createElement("button");
  cancel_button.type = "submit";
  cancel_button.value = "cancel";
  cancel_button.textContent = text.expert.cancel;
  const confirm_button = document.createElement("button");
  confirm_button.type = "submit";
  confirm_button.value = "confirm";
  confirm_button.textContent = text.expert.confirm;
  actions.append(cancel_button, confirm_button);

  dialog.append(sentence, actions);
  dialog.addEventListener("close", () => {
    if (dialog.returnValue !== "confirm") return;
    toggle_expert();
    navigate({ name: "config_hub" });
  });

  expert_button.addEventListener("click", () => {
    if (read_expert()) {
      toggle_expert();
      navigate({ name: "config_hub" });
      return;
    }
    dialog.returnValue = "";
    dialog.showModal();
  });

  return [expert_button, dialog];
}

export function render_config_hub_page(mount_point: HTMLElement, navigate: Navigate): void {
  mount_point.replaceChildren();

  const text = current_UI_strings();

  const page_heading = document.createElement("h1");
  page_heading.textContent = text.config_hub.page_heading;

  const appearance_button = document.createElement("button");
  appearance_button.type = "button";
  appearance_button.textContent = text.config_hub.appearance;
  appearance_button.addEventListener("click", () => navigate({ name: "appearance" }));

  const language_button = document.createElement("button");
  language_button.type = "button";
  language_button.textContent = text.config_hub.language;
  language_button.addEventListener("click", () => navigate({ name: "language" }));

  const technical_config_button = document.createElement("button");
  technical_config_button.type = "button";
  technical_config_button.textContent = text.config_hub.technical_config;
  technical_config_button.addEventListener("click", () => navigate({ name: "technical_config" }));

  const backup_restore_button = document.createElement("button");
  backup_restore_button.type = "button";
  backup_restore_button.textContent = text.config_hub.backup_restore;
  backup_restore_button.addEventListener("click", () => navigate({ name: "backup_restore" }));

  const what_otis_keeps_button = document.createElement("button");
  what_otis_keeps_button.type = "button";
  what_otis_keeps_button.textContent = text.config_hub.what_otis_keeps;
  what_otis_keeps_button.addEventListener("click", () => navigate({ name: "what_otis_keeps" }));

  // Usage, an expert entry: shown while expert is on, like the clock it explains.
  const usage_button = document.createElement("button");
  usage_button.type = "button";
  usage_button.className = "expert";
  usage_button.textContent = text.config_hub.usage;
  usage_button.addEventListener("click", () => navigate({ name: "usage" }));

  const reread_intro_button = document.createElement("button");
  reread_intro_button.type = "button";
  reread_intro_button.textContent = text.config_hub.reread_intro;
  reread_intro_button.addEventListener("click", () => navigate({ name: "reread_intro" }));

  const manual_link = document.createElement("a");
  manual_link.id = "manual_link";
  manual_link.href = "Otis_Manual.html";
  manual_link.target = "_blank";
  manual_link.rel = "noopener";
  manual_link.textContent = text.config_hub.manual;

  const pagemark_tab_button = document.createElement("button");
  pagemark_tab_button.type = "button";
  pagemark_tab_button.textContent = text.config_hub.pagemark_tab;
  pagemark_tab_button.addEventListener("click", () => open_pagemark_tab());

  const diagnostics_log_button = document.createElement("button");
  diagnostics_log_button.type = "button";
  diagnostics_log_button.textContent = text.config_hub.diagnostics_log;
  diagnostics_log_button.addEventListener("click", () => {
    void open_log_export_overlay();
  });

  // The entries in four groups by what they are about, in a grid, so the hub reads as a map of the place rather than a row of buttons. The expert switch's dialog stays outside the grid, where the browser centres it.
  const [expert_button, expert_dialog] = build_expert_switch(navigate);
  const groups = document.createElement("div");
  groups.id = "config_hub_groups";
  groups.append(
    build_group(text.config_hub.group_interface, [appearance_button, language_button]),
    build_group(text.config_hub.group_help, [manual_link, reread_intro_button]),
    build_group(text.config_hub.group_your_data, [
      backup_restore_button,
      what_otis_keeps_button,
      pagemark_tab_button,
      usage_button,
    ]),
    build_group(text.config_hub.group_under_the_hood, [technical_config_button, diagnostics_log_button, expert_button]),
  );

  mount_point.append(page_heading, groups, expert_dialog);
}

function build_group(heading_text: string, entries: readonly HTMLElement[]): HTMLElement {
  const group = document.createElement("section");
  group.className = "config-hub-group";
  const heading = document.createElement("h2");
  heading.textContent = heading_text;
  const entry_list = document.createElement("div");
  entry_list.className = "config-hub-entries";
  entry_list.append(...entries);
  group.append(heading, entry_list);
  return group;
}
