import { describe, it, expect, beforeAll, afterEach, vi } from "vitest";

import { open_log_export_overlay } from "@src/diagnostics/log_export_overlay";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import { install_thinking_visual_hotkeys } from "@src/thinking_visuals/thinking_visual_hotkey_listener";

// Installed once for the whole file: every install adds another document listener, and the application installs exactly one.
beforeAll(() => {
  install_thinking_visual_hotkeys();
});

afterEach(() => {
  document.body.replaceChildren();
});

function hotkey_button(hotkey: string, parent: HTMLElement = document.body): { button: HTMLButtonElement; clicks: () => number } {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.thinkingVisualHotkey = hotkey;
  let click_count = 0;
  button.addEventListener("click", () => {
    click_count += 1;
  });
  parent.append(button);
  return { button, clicks: () => click_count };
}

function wrapper_with(attribute: string): HTMLDivElement {
  const wrapper = document.createElement("div");
  wrapper.setAttribute(attribute, "");
  document.body.append(wrapper);
  return wrapper;
}

function press(key: string, modifiers: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...modifiers });
  document.dispatchEvent(event);
  return event;
}

describe("thinking_visual_hotkey_listener — install_thinking_visual_hotkeys", () => {
  it("clicks the visible button carrying the pressed key once and prevents the default", () => {
    const { clicks } = hotkey_button("f");
    const event = press("f");
    expect(clicks()).toBe(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it("does not click a button inside a hidden ancestor", () => {
    const { clicks } = hotkey_button("f", wrapper_with("hidden"));
    press("f");
    expect(clicks()).toBe(0);
  });

  it("does not click a button inside an inert ancestor", () => {
    const { clicks } = hotkey_button("f", wrapper_with("inert"));
    press("f");
    expect(clicks()).toBe(0);
  });

  it("does nothing while the diagnostics log overlay is open", async () => {
    const { clicks } = hotkey_button("f");
    await open_log_export_overlay();
    press("f");
    expect(clicks()).toBe(0);
    const close_button = Array.from(document.body.querySelectorAll<HTMLButtonElement>(".log-export-overlay button")).find(
      (candidate) => candidate.textContent === UI_strings_english.log_export.close,
    );
    close_button?.click();
  });

  it("does nothing while a dialog is open", () => {
    const { clicks } = hotkey_button("f");
    const dialog = document.createElement("dialog");
    dialog.setAttribute("open", "");
    document.body.append(dialog);
    press("f");
    expect(clicks()).toBe(0);
  });

  it("ignores a press with Ctrl and a key repeat", () => {
    const { clicks } = hotkey_button("f");
    press("f", { ctrlKey: true });
    press("f", { repeat: true });
    expect(clicks()).toBe(0);
  });

  it("clicks nothing and leaves the default for a key no button carries", () => {
    const { clicks } = hotkey_button("f");
    const event = press("q");
    expect(clicks()).toBe(0);
    expect(event.defaultPrevented).toBe(false);
  });

  it("clicks only the first of two buttons carrying the same key, in document order", () => {
    const first = hotkey_button("f");
    const second = hotkey_button("f");
    press("f");
    expect(first.clicks()).toBe(1);
    expect(second.clicks()).toBe(0);
  });

  it("does not deliver the press to a keydown listener that the click adds to document", () => {
    const added_listener = vi.fn();
    const { button, clicks } = hotkey_button("c");
    button.addEventListener("click", () => document.addEventListener("keydown", added_listener));
    try {
      press("c");
      expect(clicks()).toBe(1);
      expect(added_listener).not.toHaveBeenCalled();
    } finally {
      document.removeEventListener("keydown", added_listener);
    }
  });
});
