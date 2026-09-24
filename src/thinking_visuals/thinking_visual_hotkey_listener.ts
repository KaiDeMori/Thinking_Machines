import { is_log_export_overlay_open } from "../diagnostics/log_export_overlay";
import { hotkey_from_key_event } from "./thinking_visual_hotkeys";

const hotkey_button_selector = "button[data-thinking-visual-hotkey]";

// One listener on document, installed at boot and scoped by the DOM: a button carrying a hotkey exists only while the shelf is rendered, and the router replaces page DOM without a teardown hook, so a listener registered by the page would accumulate. Listening on document also keeps the press from reaching the world it opens: that world adds its own keydown listener to document during this dispatch, and the DOM does not invoke a listener added to the target it is already dispatching at.
export function install_thinking_visual_hotkeys(): void {
  document.addEventListener("keydown", (event) => {
    const hotkey = hotkey_from_key_event(event);
    if (hotkey === null) return;
    if (is_log_export_overlay_open() || document.querySelector("dialog[open]") !== null) return;
    const button = find_pressable_hotkey_button(hotkey);
    if (!button) return;
    event.preventDefault();
    button.click();
  });
}

function find_pressable_hotkey_button(hotkey: string): HTMLButtonElement | undefined {
  return Array.from(document.querySelectorAll<HTMLButtonElement>(hotkey_button_selector)).find(
    (button) =>
      button.dataset.thinkingVisualHotkey === hotkey && button.closest("[hidden], [inert]") === null && !button.disabled,
  );
}
