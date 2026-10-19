import "../styles/config_hub.css";
import type { Navigate } from "../app_router";
import { open_log_export_overlay } from "../diagnostics/log_export_overlay";
import { current_UI_strings } from "../localisation/current_UI_strings";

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

  const reread_intro_button = document.createElement("button");
  reread_intro_button.type = "button";
  reread_intro_button.textContent = text.config_hub.reread_intro;
  reread_intro_button.addEventListener("click", () => navigate({ name: "reread_intro" }));

  const manual_link = document.createElement("a");
  manual_link.className = "config-hub-link";
  manual_link.href = "Otis_Manual.html";
  manual_link.target = "_blank";
  manual_link.rel = "noopener";
  manual_link.textContent = text.config_hub.manual;

  const diagnostics_log_button = document.createElement("button");
  diagnostics_log_button.type = "button";
  diagnostics_log_button.textContent = text.config_hub.diagnostics_log;
  diagnostics_log_button.addEventListener("click", () => {
    void open_log_export_overlay();
  });

  mount_point.append(
    page_heading,
    appearance_button,
    language_button,
    technical_config_button,
    backup_restore_button,
    what_otis_keeps_button,
    reread_intro_button,
    manual_link,
    diagnostics_log_button,
  );
}
