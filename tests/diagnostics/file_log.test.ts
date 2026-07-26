import { describe, it, expect } from "vitest";

import type { Message_create_params } from "@src/anthropic/anthropic_types";
import { key_to_safe_filename_stem } from "@src/dev/file_log_dev_plugin";
import {
  abbreviate_log_body,
  format_log_entry,
  plan_request_envelope,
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

  it("replaces an array-shaped (cache-marked) system prompt with its line count", () => {
    const abbreviated = abbreviate_log_body({
      system: [{ type: "text", text: "line one\nline two", cache_control: { type: "ephemeral" } }],
    }) as { system: string };
    expect(abbreviated.system).toBe("[system prompt · 2 lines]");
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

  it("removes a thinking block's signature while keeping its other fields", () => {
    const abbreviated = abbreviate_log_body({
      content: [
        { type: "thinking", thinking: "", signature: "EsYCCokBCBAYAipA..." },
        { type: "text", text: "The answer is Alice." },
      ],
    }) as { content: Record<string, unknown>[] };
    expect(abbreviated.content[0]).toEqual({
      type: "thinking",
      thinking: "",
      signature: "[signature removed in abbreviated log]",
    });
    expect(abbreviated.content[1]).toEqual({ type: "text", text: "The answer is Alice." });
  });

  it("removes a redacted_thinking block's data while keeping its other fields", () => {
    const abbreviated = abbreviate_log_body({
      content: [
        { type: "redacted_thinking", data: "EmwKAhgBEgy..." },
        { type: "text", text: "The answer is Alice." },
      ],
    }) as { content: Record<string, unknown>[] };
    expect(abbreviated.content[0]).toEqual({
      type: "redacted_thinking",
      data: "[data removed in abbreviated log]",
    });
    expect(abbreviated.content[1]).toEqual({ type: "text", text: "The answer is Alice." });
  });

  it("removes each web search result's encrypted_content while keeping title and url", () => {
    const abbreviated = abbreviate_log_body({
      content: [
        {
          type: "web_search_tool_result",
          tool_use_id: "s1",
          content: [
            { type: "web_search_result", title: "Source A", url: "https://a.example", encrypted_content: "x", page_age: null },
          ],
        },
      ],
    }) as { content: [{ content: Record<string, unknown>[] }] };
    expect(abbreviated.content[0].content[0]).toEqual({
      type: "web_search_result",
      title: "Source A",
      url: "https://a.example",
      encrypted_content: "[encrypted_content removed in abbreviated log]",
      page_age: null,
    });
  });

  it("removes an encrypted code execution result's encrypted_stdout while keeping the rest", () => {
    const abbreviated = abbreviate_log_body({
      content: [
        {
          type: "code_execution_tool_result",
          tool_use_id: "c1",
          content: {
            type: "encrypted_code_execution_result",
            content: [],
            encrypted_stdout: "x",
            return_code: 0,
            stderr: "",
          },
        },
      ],
    }) as { content: [{ content: Record<string, unknown> }] };
    expect(abbreviated.content[0].content).toEqual({
      type: "encrypted_code_execution_result",
      content: [],
      encrypted_stdout: "[encrypted_stdout removed in abbreviated log]",
      return_code: 0,
      stderr: "",
    });
  });
});

describe("file_log — plan_request_envelope", () => {
  const make_request = (
    system: string,
  ): Message_create_params => ({
    model: "test-model",
    max_tokens: 10,
    system,
    tools: [],
    messages: [{ role: "user", content: "hello" }],
  });

  it("emits the envelope (without messages) when none was logged before", () => {
    const { sections, envelope_json } = plan_request_envelope(undefined, make_request("system text"));
    expect(sections.map((section) => section.title)).toEqual(["request envelope"]);
    expect(sections[0].body).not.toHaveProperty("messages");
    expect((sections[0].body as { system: string }).system).toBe("system text");
    expect(envelope_json).toContain("system text");
  });

  it("skips the envelope when it is unchanged", () => {
    const first = plan_request_envelope(undefined, make_request("system text"));
    const { sections } = plan_request_envelope(first.envelope_json, make_request("system text"));
    expect(sections).toEqual([]);
  });

  it("emits the envelope again when the system prompt changes", () => {
    const first = plan_request_envelope(undefined, make_request("system text"));
    const { sections } = plan_request_envelope(first.envelope_json, make_request("different system"));
    expect(sections.map((section) => section.title)).toEqual(["request envelope"]);
  });
});
