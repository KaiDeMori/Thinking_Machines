import { describe, it, expect } from "vitest";

import notices_source from "../../otis/system_notices.md?raw";
import { parse_activity_sections } from "@src/otis/ruse_generator_activity";
import { chat_notice_for, technical_detail_of, templated_notice_keys } from "@src/otis/system_notices";

const sections = parse_activity_sections(notices_source);

function placeholders_in(text: string): string[] {
  return [...text.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]);
}

describe("system notices — the authored markdown", () => {
  it("every placeholder is supplied by its section's declared keys", () => {
    for (const [name, text] of Object.entries(sections)) {
      const placeholders = placeholders_in(text);
      if (placeholders.length === 0) continue;
      const keys = templated_notice_keys[name];
      if (!keys) {
        throw new Error(`section '${name}' has placeholders but no declared keys`);
      }
      for (const placeholder of placeholders) {
        expect(
          keys.includes(placeholder),
          `section '${name}' uses {{${placeholder}}} with no matching key`,
        ).toBe(true);
      }
    }
  });

  it("carries one section per failure state", () => {
    const expected = [
      "refused",
      "reply_truncated",
      "context_exhausted",
      "reply_empty",
      "tool_rounds_exhausted",
      "request_unreachable",
      "access_rejected",
      "provider_transient",
      "request_invalid",
    ];
    for (const name of expected) {
      expect(sections[name], `missing '${name}' section`).toBeTruthy();
    }
  });
});

describe("chat_notice_for", () => {
  it("returns the verbatim authored sentence for a state that carries no payload", () => {
    expect(chat_notice_for({ status: "context_exhausted" })).toBe(sections.context_exhausted);
  });

  it("fills the http_status slot for provider_transient", () => {
    const notice = chat_notice_for({ status: "provider_transient", http_status: 529, message: "overloaded" });
    expect(notice).toContain("529");
    expect(notice).not.toContain("{{http_status}}");
  });

  it("appends the state's payload as a fenced JSON block beneath the sentence", () => {
    const notice = chat_notice_for({
      status: "provider_transient",
      http_status: 529,
      error_type: "overloaded_error",
      message: "Overloaded",
      request_id: "req_123",
    });
    expect(notice.startsWith(sections.provider_transient.replace("{{http_status}}", "529"))).toBe(true);
    expect(notice).toContain("\n\n```json\n");
    expect(notice).toContain('"request_id": "req_123"');
    expect(notice).toContain('"error_type": "overloaded_error"');
    expect(notice.endsWith("\n```")).toBe(true);
  });
});

describe("technical_detail_of", () => {
  it("is null for a state whose only field is its name", () => {
    expect(technical_detail_of({ status: "context_exhausted" })).toBeNull();
  });

  it("renders every field but the name, pretty-printed", () => {
    expect(technical_detail_of({ status: "reply_empty", content_block_types: ["thinking"] })).toBe(
      '```json\n{\n  "content_block_types": [\n    "thinking"\n  ]\n}\n```',
    );
  });
});
