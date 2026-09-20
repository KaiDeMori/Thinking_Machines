import { describe, it, expect, beforeAll, beforeEach } from "vitest";

import {
  install_model_selection_hotkey,
  is_model_selection_hotkey,
  model_selection_section_id,
} from "@src/model_selection_hotkey";
import {
  read_model_selection_revealed,
  write_model_selection_revealed,
} from "@src/storage/technical_config_storage";

describe("is_model_selection_hotkey", () => {
  const base = { code: "KeyL", ctrlKey: true, shiftKey: true, altKey: false, metaKey: false, repeat: false };

  it("matches Ctrl+Shift+KeyL", () => {
    expect(is_model_selection_hotkey(base)).toBe(true);
  });

  it("requires a Ctrl or Cmd modifier, and Shift", () => {
    expect(is_model_selection_hotkey({ ...base, ctrlKey: false })).toBe(false);
    expect(is_model_selection_hotkey({ ...base, shiftKey: false })).toBe(false);
  });

  it("accepts Cmd in place of Ctrl", () => {
    expect(is_model_selection_hotkey({ ...base, ctrlKey: false, metaKey: true })).toBe(true);
  });

  it("rejects the chord with Alt added", () => {
    expect(is_model_selection_hotkey({ ...base, altKey: true })).toBe(false);
  });

  it("rejects a held key repeating", () => {
    expect(is_model_selection_hotkey({ ...base, repeat: true })).toBe(false);
  });

  it("rejects any other physical key", () => {
    expect(is_model_selection_hotkey({ ...base, code: "KeyF" })).toBe(false);
  });

  it("ignores the key field — a layout that produces another character on that physical key still matches", () => {
    const foreign_layout_event = new KeyboardEvent("keydown", {
      key: "@",
      code: "KeyL",
      ctrlKey: true,
      shiftKey: true,
    });
    expect(is_model_selection_hotkey(foreign_layout_event)).toBe(true);
  });
});

describe("install_model_selection_hotkey", () => {
  // Installed once for the whole block: the listener has no teardown, so calling install per test
  // would stack listeners on document and toggle the flag more than once per keypress.
  beforeAll(() => {
    install_model_selection_hotkey();
  });

  beforeEach(() => {
    window.localStorage.clear();
    document.body.replaceChildren();
  });

  function press_hotkey(): void {
    document.dispatchEvent(
      new KeyboardEvent("keydown", { code: "KeyL", ctrlKey: true, shiftKey: true, bubbles: true }),
    );
  }

  function mount_section(): HTMLElement {
    const section = document.createElement("section");
    section.id = model_selection_section_id;
    section.hidden = true;
    document.body.append(section);
    return section;
  }

  it("toggles the stored reveal flag on each press while the section is mounted", () => {
    mount_section();
    expect(read_model_selection_revealed()).toBe(false);
    press_hotkey();
    expect(read_model_selection_revealed()).toBe(true);
    press_hotkey();
    expect(read_model_selection_revealed()).toBe(false);
  });

  it("flips the section's hidden state", () => {
    const section = mount_section();

    press_hotkey();
    expect(section.hidden).toBe(false);
    press_hotkey();
    expect(section.hidden).toBe(true);
  });

  it("does nothing on a page without the section", () => {
    expect(read_model_selection_revealed()).toBe(false);
    press_hotkey();
    expect(read_model_selection_revealed()).toBe(false);
  });

  it("does nothing to the flag or the DOM for an unrelated key", () => {
    write_model_selection_revealed(false);
    document.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyF", ctrlKey: true, shiftKey: true }));
    expect(read_model_selection_revealed()).toBe(false);
  });
});
