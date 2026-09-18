import { describe, it, expect, vi, afterEach } from "vitest";

import { build_download_filename, trigger_file_download } from "@src/ui/file_download";

describe("file_download — build_download_filename", () => {
  it("names the file OTIS_<what>_<date>_<time>.<extension> from the local clock, with two-digit parts", () => {
    const local = new Date(2026, 8, 18, 9, 7);
    expect(build_download_filename("backup", "zip", local)).toBe("OTIS_backup_2026-09-18_09-07.zip");
  });

  it("keeps two-digit parts as they are", () => {
    const local = new Date(2026, 11, 3, 23, 59);
    expect(build_download_filename("diagnostics_log", "md", local)).toBe(
      "OTIS_diagnostics_log_2026-12-03_23-59.md",
    );
  });

  it("uses only characters every filesystem accepts", () => {
    expect(build_download_filename("backup", "zip", new Date(2026, 0, 1, 0, 0))).toMatch(/^[A-Za-z0-9_.-]+$/);
  });
});

describe("file_download — trigger_file_download", () => {
  const object_url = "blob:test/object-url";
  const original_create_object_url = URL.createObjectURL;
  const original_revoke_object_url = URL.revokeObjectURL;

  afterEach(() => {
    URL.createObjectURL = original_create_object_url;
    URL.revokeObjectURL = original_revoke_object_url;
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("clicks an attached anchor carrying the filename and the object URL, removes it, and revokes the URL only after the download has had time to start", () => {
    vi.useFakeTimers();
    const create_object_url = vi.fn(() => object_url);
    const revoke_object_url = vi.fn();
    URL.createObjectURL = create_object_url;
    URL.revokeObjectURL = revoke_object_url;

    let clicked: HTMLAnchorElement | null = null;
    let attached_at_click = false;
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      clicked = this;
      attached_at_click = this.isConnected;
    });

    const content = new Blob(["log text"], { type: "text/markdown" });
    trigger_file_download("OTIS_diagnostics_log_2026-09-18_09-07.md", content);

    expect(create_object_url).toHaveBeenCalledWith(content);
    expect(clicked).not.toBeNull();
    expect(clicked!.download).toBe("OTIS_diagnostics_log_2026-09-18_09-07.md");
    expect(clicked!.href).toBe(object_url);
    expect(attached_at_click).toBe(true);
    expect(clicked!.isConnected).toBe(false);

    expect(revoke_object_url).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(revoke_object_url).toHaveBeenCalledWith(object_url);
  });
});
