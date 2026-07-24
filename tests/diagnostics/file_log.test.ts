import { describe, it, expect } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";

import { key_to_safe_filename_stem } from "@src/dev/file_log_dev_plugin";
import {
  abbreviate_log_body,
  format_log_entry,
  plan_incremental_request,
} from "@src/diagnostics/file_log";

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
  it("replaces the system prompt with its line count", () => {
    const abbreviated = abbreviate_log_body({ system: "line one\nline two\nline three" }) as {
      system: string;
    };
    expect(abbreviated.system).toBe("[system prompt · 3 lines]");
  });

  it("removes each tool description while keeping name and input_schema", () => {
    const input_schema = { type: "object", properties: {} };
    const abbreviated = abbreviate_log_body({
      tools: [{ name: "notebook_read_page", description: "Read the full markdown.", input_schema }],
    }) as { tools: Record<string, unknown>[] };
    expect(abbreviated.tools[0]).toEqual({
      name: "notebook_read_page",
      description: "[description removed in abbreviated log]",
      input_schema,
    });
  });

  it("leaves a native tool without a description untouched", () => {
    const native = { name: "web_search", type: "web_search_20260318" };
    const abbreviated = abbreviate_log_body({ tools: [native] }) as { tools: unknown[] };
    expect(abbreviated.tools[0]).toEqual(native);
  });

  it("passes a body that is not a request object through unchanged", () => {
    const message = { role: "user", content: "how can you be sure?" };
    expect(abbreviate_log_body(message)).toEqual(message);
  });
});

describe("file_log — plan_incremental_request", () => {
  const make_request = (
    messages: Anthropic.MessageParam[],
  ): Anthropic.MessageCreateParamsNonStreaming => ({
    model: "test-model",
    max_tokens: 10,
    system: "system text",
    tools: [],
    messages,
  });

  it("emits the envelope and the first user message from empty progress", () => {
    const request = make_request([{ role: "user", content: "hello" }]);
    const { sections, progress } = plan_incremental_request({ message_count: 0 }, request);
    expect(sections.map((section) => section.title)).toEqual(["request envelope", "messages"]);
    expect(sections[1].body).toEqual([{ role: "user", content: "hello" }]);
    expect(progress.message_count).toBe(1);
  });

  it("skips the envelope when it has not changed and logs only the new user message", () => {
    const first = plan_incremental_request(
      { message_count: 0 },
      make_request([{ role: "user", content: "u1" }]),
    );
    const { sections } = plan_incremental_request(
      first.progress,
      make_request([
        { role: "user", content: "u1" },
        { role: "assistant", content: "a1" },
        { role: "user", content: "u2" },
      ]),
    );
    expect(sections.map((section) => section.title)).toEqual(["messages"]);
    expect(sections[0].body).toEqual([{ role: "user", content: "u2" }]);
  });

  it("drops assistant messages from the newly appended slice", () => {
    const first = plan_incremental_request(
      { message_count: 0 },
      make_request([{ role: "user", content: "u1" }]),
    );
    const { sections } = plan_incremental_request(
      first.progress,
      make_request([
        { role: "user", content: "u1" },
        { role: "assistant", content: "tool_use" },
        { role: "user", content: "tool_result" },
      ]),
    );
    expect(sections.map((section) => section.title)).toEqual(["messages"]);
    expect(sections[0].body).toEqual([{ role: "user", content: "tool_result" }]);
  });
});
