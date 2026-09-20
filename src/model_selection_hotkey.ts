import {
  read_model_selection_revealed,
  write_model_selection_revealed,
} from "./storage/technical_config_storage";

export const model_selection_section_id = "model_selection_section";

export function is_model_selection_hotkey(
  event: Pick<KeyboardEvent, "code" | "ctrlKey" | "shiftKey" | "altKey" | "metaKey" | "repeat">,
): boolean {
  // Cmd stands in for Ctrl on macOS, as the send shortcut in the prompt box already allows.
  return (
    (event.ctrlKey || event.metaKey) &&
    event.shiftKey &&
    !event.altKey &&
    !event.repeat &&
    event.code === "KeyL"
  );
}

// The hotkey only toggles the visibility flag; the selection itself stays in force either way.
// The section element is in the DOM only while its page is rendered, so its presence is what
// scopes the hotkey to that page. The DOM lookup is also the whole coupling to the page: the page
// cannot register its own listener on document for this, since the router replaces page DOM with
// replaceChildren and has no teardown hook, so such a listener would accumulate on every render.
export function install_model_selection_hotkey(): void {
  document.addEventListener("keydown", (event) => {
    if (!is_model_selection_hotkey(event)) return;
    const section = document.getElementById(model_selection_section_id);
    if (!section) return;
    event.preventDefault();
    const revealed = !read_model_selection_revealed();
    write_model_selection_revealed(revealed);
    section.hidden = !revealed;
  });
}
