import { describe, it, expect, afterEach, vi } from "vitest";

vi.mock("@src/ui/file_download", async (import_original) => {
  const actual = await import_original<typeof import("@src/ui/file_download")>();
  return { ...actual, trigger_file_download: vi.fn() };
});

import {
  is_log_export_hotkey,
  is_log_export_overlay_open,
  open_log_export_overlay,
} from "@src/diagnostics/log_export_overlay";
import { UI_strings_deutsch } from "@src/localisation/UI_strings_deutsch";
import { UI_strings_english } from "@src/localisation/UI_strings_english";
import {
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";
import { trigger_file_download } from "@src/ui/file_download";

const download_mock = vi.mocked(trigger_file_download);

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

  it("requires a Ctrl or Cmd modifier, and Shift", () => {
    expect(is_log_export_hotkey({ ...base, ctrlKey: false })).toBe(false);
    expect(is_log_export_hotkey({ ...base, shiftKey: false })).toBe(false);
  });

  it("accepts Cmd in place of Ctrl", () => {
    expect(is_log_export_hotkey({ ...base, ctrlKey: false, metaKey: true })).toBe(true);
  });

  it("rejects the chord with Alt added", () => {
    expect(is_log_export_hotkey({ ...base, altKey: true })).toBe(false);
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

  it("reports itself open from the moment it opens until it closes", async () => {
    expect(is_log_export_overlay_open()).toBe(false);
    const opening = open_log_export_overlay();
    expect(is_log_export_overlay_open()).toBe(true);
    await opening;
    click_button_labelled(find_overlays()[0]!, UI_strings_english.log_export.close);
    expect(is_log_export_overlay_open()).toBe(false);
  });

  it("closes on Escape", async () => {
    await open_log_export_overlay();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(find_overlays()).toHaveLength(0);
  });

  it("hands the shown text to the browser as a dated markdown download and reports the filename", async () => {
    download_mock.mockReset();
    await open_log_export_overlay();
    const overlay = find_overlays()[0]!;
    click_button_labelled(overlay, UI_strings_english.log_export.save_to_file);
    expect(download_mock).toHaveBeenCalledTimes(1);
    const [filename, content] = download_mock.mock.calls[0]!;
    expect(filename).toMatch(/^OTIS_diagnostics_log_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}\.md$/);
    expect(content.type).toBe("text/markdown");
    expect(await content.text()).toBe(overlay.querySelector("textarea")!.value);
    expect(overlay.querySelector(".log-export-overlay-status")?.textContent).toBe(
      UI_strings_english.common.download_started(filename),
    );
  });

  it("opens in the document's language after a storage halt, without calling the storage failure handler", async () => {
    const halt_handler_calls: number[] = [];
    register_storage_failure_handler(() => halt_handler_calls.push(1));
    window.localStorage.setItem("otis_dio_folded_categories", "not json");
    window.localStorage.setItem("otis_dio_watch_time_by_world", "not json");
    window.localStorage.setItem("otis_dio_expert_world_ids", "not json");
    document.documentElement.lang = "de";
    try {
      await open_log_export_overlay();
      const overlays = find_overlays();
      expect(overlays).toHaveLength(1);
      expect(overlays[0]!.querySelector("h1")?.textContent).toBe(UI_strings_deutsch.log_export.page_heading);
      expect(halt_handler_calls).toHaveLength(0);
      click_button_labelled(overlays[0]!, UI_strings_deutsch.log_export.close);
    } finally {
      clear_storage_failure_handler();
      window.localStorage.clear();
      document.documentElement.lang = "";
    }
  });
});
