import { describe, it, expect, afterEach } from "vitest";

import {
  is_log_export_hotkey,
  open_log_export_overlay,
} from "@src/diagnostics/log_export_overlay";
import { UI_strings_english } from "@src/localisation/UI_strings_english";

const overlay_selector = ".log-export-overlay";

function find_overlays(): HTMLElement[] {
  return Array.from(document.body.querySelectorAll<HTMLElement>(overlay_selector));
}

function click_button_labelled(overlay: HTMLElement, label: string): void {
  const button = Array.from(overlay.querySelectorAll("button")).find(
    (candidate) => candidate.textContent === label,
  );
  if (!button) throw new Error(`no button labelled ${label}`);
  button.click();
}

describe("log_export_overlay — is_log_export_hotkey", () => {
  const base = { key: "f", ctrlKey: true, shiftKey: true, altKey: false, metaKey: false };

  it("matches Ctrl+Shift+F regardless of the letter's case", () => {
    expect(is_log_export_hotkey(base)).toBe(true);
    expect(is_log_export_hotkey({ ...base, key: "F" })).toBe(true);
  });

  it("requires both Ctrl and Shift", () => {
    expect(is_log_export_hotkey({ ...base, ctrlKey: false })).toBe(false);
    expect(is_log_export_hotkey({ ...base, shiftKey: false })).toBe(false);
  });

  it("rejects the chord with Alt or Meta added", () => {
    expect(is_log_export_hotkey({ ...base, altKey: true })).toBe(false);
    expect(is_log_export_hotkey({ ...base, metaKey: true })).toBe(false);
  });

  it("rejects any other letter", () => {
    expect(is_log_export_hotkey({ ...base, key: "l" })).toBe(false);
  });
});

describe("log_export_overlay — open_log_export_overlay", () => {
  afterEach(() => {
    for (const overlay of find_overlays()) {
      click_button_labelled(overlay, UI_strings_english.log_export.close);
    }
  });

  it("mounts one overlay on the body and shows the empty state when no log can be read", async () => {
    await open_log_export_overlay();
    const overlays = find_overlays();
    expect(overlays).toHaveLength(1);
    const log_area = overlays[0]!.querySelector("textarea");
    expect(log_area?.readOnly).toBe(true);
    expect(log_area?.value).toBe(UI_strings_english.log_export.empty);
  });

  it("opens only once while an overlay is already shown", async () => {
    await open_log_export_overlay();
    await open_log_export_overlay();
    expect(find_overlays()).toHaveLength(1);
  });

  it("closes on the close button and can open again afterwards", async () => {
    await open_log_export_overlay();
    click_button_labelled(find_overlays()[0]!, UI_strings_english.log_export.close);
    expect(find_overlays()).toHaveLength(0);
    await open_log_export_overlay();
    expect(find_overlays()).toHaveLength(1);
  });

  it("closes on Escape", async () => {
    await open_log_export_overlay();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(find_overlays()).toHaveLength(0);
  });
});
