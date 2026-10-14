import "../styles/log_export_overlay.css";

import { UI_strings_for_locale } from "../localisation/current_UI_strings";
import { locale_id_for_document_language } from "../localisation/document_language";
import { build_download_filename, trigger_file_download } from "../ui/file_download";
import { read_browser_log_as_markdown } from "./browser_log_store";

const hotkey_letter = "f";
const log_filename_subject = "diagnostics_log";
const log_file_extension = "md";
const log_media_type = "text/markdown";

let open_overlay: HTMLElement | null = null;

export function install_log_export_hotkey(): void {
  document.addEventListener("keydown", (event) => {
    if (!is_log_export_hotkey(event)) return;
    event.preventDefault();
    void open_log_export_overlay();
  });
}

export function is_log_export_overlay_open(): boolean {
  return open_overlay !== null;
}

export function is_log_export_hotkey(
  event: Pick<KeyboardEvent, "key" | "ctrlKey" | "shiftKey" | "altKey" | "metaKey">,
): boolean {
  // Cmd stands in for Ctrl on macOS, as the send shortcut in the prompt box already allows.
  return (
    (event.ctrlKey || event.metaKey) &&
    event.shiftKey &&
    !event.altKey &&
    event.key.toLowerCase() === hotkey_letter
  );
}

// Mounted on the body, not the app root, so it opens even when a page failed to render.
export async function open_log_export_overlay(): Promise<void> {
  if (open_overlay) return;
  // The language comes from the document root, which every navigation sets, so the export opens without reading storage, also after a storage halt.
  const text = UI_strings_for_locale(locale_id_for_document_language());

  const overlay = document.createElement("section");
  overlay.className = "log-export-overlay";

  const heading = document.createElement("h1");
  heading.textContent = text.log_export.page_heading;

  const actions = document.createElement("div");
  actions.className = "log-export-overlay-actions";

  const copy_button = document.createElement("button");
  copy_button.type = "button";
  copy_button.textContent = text.log_export.copy;

  const save_button = document.createElement("button");
  save_button.type = "button";
  save_button.textContent = text.log_export.save_to_file;

  const close_button = document.createElement("button");
  close_button.type = "button";
  close_button.textContent = text.log_export.close;

  const status_line = document.createElement("p");
  status_line.className = "log-export-overlay-status";

  actions.append(copy_button, save_button, close_button, status_line);

  const log_area = document.createElement("textarea");
  log_area.readOnly = true;
  log_area.spellcheck = false;
  log_area.wrap = "off";

  overlay.append(heading, actions, log_area);
  document.body.append(overlay);
  open_overlay = overlay;

  const close = () => {
    document.removeEventListener("keydown", close_on_escape, true);
    overlay.remove();
    open_overlay = null;
  };
  function close_on_escape(event: KeyboardEvent): void {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    close();
  }
  document.addEventListener("keydown", close_on_escape, true);

  close_button.addEventListener("click", close);
  copy_button.addEventListener("click", () => {
    void copy_to_clipboard(log_area).then((copied) => {
      status_line.textContent = copied ? text.log_export.copied : text.log_export.copy_failed;
    });
  });
  save_button.addEventListener("click", () => {
    const filename = build_download_filename(log_filename_subject, log_file_extension, new Date());
    trigger_file_download(filename, new Blob([log_area.value], { type: log_media_type }));
    status_line.textContent = text.common.download_started(filename);
  });

  const markdown = await read_browser_log_as_markdown();
  log_area.value = markdown || text.log_export.empty;
  // The log is oldest entry first, so the view opens at its end, on the newest entry.
  log_area.scrollTop = log_area.scrollHeight;
  copy_button.focus();
}

// The clipboard API needs a secure context; selecting the text and issuing the copy command works over plain HTTP as well.
async function copy_to_clipboard(log_area: HTMLTextAreaElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(log_area.value);
    return true;
  } catch {
    try {
      log_area.focus();
      log_area.select();
      return document.execCommand("copy");
    } catch {
      return false;
    }
  }
}
