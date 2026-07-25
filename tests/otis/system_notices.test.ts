import { describe, it, expect } from "vitest";

import notices_source from "../../otis/system_notices.md?raw";
import { parse_activity_sections } from "@src/otis/ruse_generator_activity";
import { chat_notice_for, templated_notice_keys } from "@src/otis/system_notices";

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
  it("returns the verbatim authored sentence for a state with no slot", () => {
    expect(chat_notice_for({ status: "reply_empty", content_block_types: [] })).toBe(sections.reply_empty);
  });

  it("fills the http_status slot for provider_transient", () => {
    const notice = chat_notice_for({ status: "provider_transient", http_status: 529, message: "overloaded" });
    expect(notice).toContain("529");
    expect(notice).not.toContain("{{http_status}}");
  });
});
