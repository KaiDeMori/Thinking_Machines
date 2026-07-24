import { describe, it, expect } from "vitest";

import { sanitize_key } from "@src/dev/file_log_dev_plugin";
import { format_record } from "@src/diagnostics/file_log";

describe("file_log — sanitize_key", () => {
  it("passes a UUID through unchanged", () => {
    expect(sanitize_key("550e8400-e29b-41d4-a716-446655440000")).toBe(
      "550e8400-e29b-41d4-a716-446655440000",
    );
  });

  it("keeps the fixed stems", () => {
    expect(sanitize_key("onboarding")).toBe("onboarding");
    expect(sanitize_key("meet_otis")).toBe("meet_otis");
  });

  it("strips path separators and collapses traversal so the write stays in the log folder", () => {
    expect(sanitize_key("../etc/passwd")).toBe("etcpasswd");
    expect(sanitize_key("..\\..\\secret")).toBe("secret");
    expect(sanitize_key("topic..name")).toBe("topicname");
  });

  it("falls back to a fixed stem when nothing usable remains", () => {
    expect(sanitize_key("")).toBe("session");
    expect(sanitize_key("///")).toBe("session");
    expect(sanitize_key("...")).toBe("session");
    expect(sanitize_key(42)).toBe("session");
    expect(sanitize_key(null)).toBe("session");
  });
});

describe("file_log — format_record", () => {
  const timestamp = "2026-01-01T00:00:00.000Z";

  it("renders a scannable header and a fenced JSON section", () => {
    const record = format_record(timestamp, "tool · soundscape", [
      { title: "input", body: { theme: "rain" } },
    ]);
    expect(record).toContain(`## ${timestamp} · tool · soundscape`);
    expect(record).toContain("input:");
    expect(record).toContain("```json");
    expect(record).toContain('"theme": "rain"');
    expect(record.endsWith("\n\n")).toBe(true);
  });

  it("emits a string body raw, without JSON fences", () => {
    const record = format_record(timestamp, "error", [{ title: "error", body: "Error: boom" }]);
    expect(record).toContain("error:\nError: boom");
    expect(record).not.toContain("```json");
  });

  it("renders a header-only record when there are no sections", () => {
    const record = format_record(timestamp, "turn_outcome · reply_ready", []);
    expect(record).toBe(`## ${timestamp} · turn_outcome · reply_ready\n\n`);
  });
});
