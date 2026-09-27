import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@src/backup/restore_backup", () => ({ restore_from_backup_file: vi.fn() }));

import { Backup_archive_error } from "@src/backup/backup_archive";
import { Persistence_schema_error } from "@src/backup/persisted_state_transfer";
import { restore_from_backup_file } from "@src/backup/restore_backup";
import { build_restore_backup_control } from "@src/backup/restore_backup_control";
import { UI_strings_english } from "@src/localisation/UI_strings_english";

const restore_mock = vi.mocked(restore_from_backup_file);
const text = UI_strings_english.backup_restore;

interface Control_parts {
  button: HTMLButtonElement;
  file_input: HTMLInputElement;
  status_line: HTMLParagraphElement;
}

function build_control(): Control_parts {
  const control = build_restore_backup_control();
  document.body.append(control);
  return {
    button: control.querySelector("button")!,
    file_input: control.querySelector("input")!,
    status_line: control.querySelector("p")!,
  };
}

function pick_file(file_input: HTMLInputElement, file: File): void {
  Object.defineProperty(file_input, "files", { value: [file], configurable: true });
  file_input.dispatchEvent(new Event("change"));
}

const sample_file = () => new File(["not really a zip"], "OTIS_backup_2026-09-18_09-07.zip");

describe("restore_backup_control — build_restore_backup_control", () => {
  beforeEach(() => {
    restore_mock.mockReset();
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it("offers a button that opens a hidden zip file picker", () => {
    const { button, file_input } = build_control();
    const open_picker = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});
    expect(button.textContent).toBe(text.restore_from_file);
    expect(file_input.type).toBe("file");
    expect(file_input.accept).toBe(".zip");
    expect(file_input.hidden).toBe(true);
    button.click();
    expect(open_picker).toHaveBeenCalledTimes(1);
  });

  it("hands the picked file and a confirm callback to the restore, and reports progress meanwhile", () => {
    restore_mock.mockReturnValue(new Promise(() => {}));
    const { button, file_input, status_line } = build_control();
    const file = sample_file();
    pick_file(file_input, file);
    expect(restore_mock).toHaveBeenCalledTimes(1);
    expect(restore_mock.mock.calls[0]![0]).toBe(file);
    expect(status_line.textContent).toBe(text.restoring);
    expect(button.disabled).toBe(true);
  });

  it("asks the browser's confirm with the localised overwrite question naming the backup's time", () => {
    restore_mock.mockReturnValue(new Promise(() => {}));
    const confirm_spy = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { file_input } = build_control();
    pick_file(file_input, sample_file());
    const confirm_overwrite = restore_mock.mock.calls[0]![1];
    const created_at = new Date("2026-09-18T12:05:00.000Z");
    expect(confirm_overwrite(created_at)).toBe(false);
    expect(confirm_spy).toHaveBeenCalledWith(text.confirm_overwrite(created_at));
  });

  it("clears the status and re-enables the button when the person declines the overwrite", async () => {
    restore_mock.mockResolvedValue("cancelled");
    const { button, file_input, status_line } = build_control();
    pick_file(file_input, sample_file());
    await vi.waitFor(() => expect(button.disabled).toBe(false));
    expect(status_line.textContent).toBe("");
  });

  it("reports an unreadable archive as not a backup", async () => {
    restore_mock.mockRejectedValue(new Backup_archive_error("unreadable", "The file is not a zip archive."));
    const { file_input, status_line } = build_control();
    pick_file(file_input, sample_file());
    await vi.waitFor(() => expect(status_line.textContent).toBe(text.not_a_backup));
  });

  it("reports a schema mismatch as a backup from another version", async () => {
    restore_mock.mockRejectedValue(new Persistence_schema_error("stores differ"));
    const { file_input, status_line } = build_control();
    pick_file(file_input, sample_file());
    await vi.waitFor(() => expect(status_line.textContent).toBe(text.schema_mismatch));
  });

  it("reports any other failure with its detail", async () => {
    restore_mock.mockRejectedValue(new Error("QuotaExceededError"));
    const { button, file_input, status_line } = build_control();
    pick_file(file_input, sample_file());
    await vi.waitFor(() => expect(status_line.textContent).toBe(text.restore_failed("QuotaExceededError")));
    expect(button.disabled).toBe(false);
  });
});
