import { describe, it, expect } from "vitest";

import { key_to_safe_filename_stem } from "@src/dev/file_log_dev_plugin";
import { abbreviate_log_body, format_log_entry } from "@src/diagnostics/file_log";

describe("file_log — key_to_safe_filename_stem", () => {
  it("passes a UUID through unchanged", () => {
    expect(key_to_safe_filename_stem("550e8400-e29b-41d4-a716-446655440000")).toBe(
      "550e8400-e29b-41d4-a716-446655440000",
    );
  });

  it("keeps the fixed stems", () => {
    expect(key_to_safe_filename_stem("onboarding")).toBe("onboarding");
    expect(key_to_safe_filename_stem("meet_otis")).toBe("meet_otis");
  });

  it("strips path separators and collapses traversal so the write stays in the log folder", () => {
    expect(key_to_safe_filename_stem("../etc/passwd")).toBe("etcpasswd");
    expect(key_to_safe_filename_stem("..\\..\\secret")).toBe("secret");
    expect(key_to_safe_filename_stem("topic..name")).toBe("topicname");
  });

  it("falls back to a fixed stem when nothing usable remains", () => {
    expect(key_to_safe_filename_stem("")).toBe("session");
    expect(key_to_safe_filename_stem("///")).toBe("session");
    expect(key_to_safe_filename_stem("...")).toBe("session");
    expect(key_to_safe_filename_stem(42)).toBe("session");
    expect(key_to_safe_filename_stem(null)).toBe("session");
  });
});

describe("file_log — format_log_entry", () => {
  const timestamp = "2026-01-01T00:00:00.000Z";

  it("renders a scannable header and a fenced JSON section", () => {
    const record = format_log_entry(timestamp, "tool · soundscape", [
      { title: "input", body: { theme: "rain" } },
    ]);
    expect(record).toContain(`## ${timestamp} · tool · soundscape`);
    expect(record).toContain("input:");
    expect(record).toContain("```json");
    expect(record).toContain('"theme": "rain"');
    expect(record.endsWith("\n\n")).toBe(true);
  });

  it("emits a string body raw, without JSON fences", () => {
    const record = format_log_entry(timestamp, "error", [{ title: "error", body: "Error: boom" }]);
    expect(record).toContain("error:\nError: boom");
    expect(record).not.toContain("```json");
  });

  it("renders a header-only record when there are no sections", () => {
    const record = format_log_entry(timestamp, "turn_outcome · reply_ready", []);
    expect(record).toBe(`## ${timestamp} · turn_outcome · reply_ready\n\n`);
  });
});

describe("file_log — abbreviate_log_body", () => {
  it("passes the body through unchanged while the seam holds no rules yet", () => {
    const body = {
      system: "x".repeat(6000),
      messages: [{ role: "user", content: "how can you be sure?" }],
      tools: [{ name: "notebook_read_page", input_schema: {} }],
    };
    expect(abbreviate_log_body(body)).toBe(body);
  });
});
