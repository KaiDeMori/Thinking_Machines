import { describe, it, expect } from "vitest";

import notices_source from "../../otis/system_notices.md?raw";
import { parse_activity_sections } from "@src/otis/ruse_generator_activity";
import {
  build_failure_block_to_otis,
  chat_notice_for,
  templated_notice_keys,
} from "@src/otis/system_notices";
import type { Stored_reply_status } from "@src/storage/topic_store";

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

  it("carries one section per failure state plus the to_otis framing", () => {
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
      "to_otis_framing",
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

describe("build_failure_block_to_otis", () => {
  it("opens with the framing line and wraps the exact chat notice as an on-screen block", () => {
    const status: Stored_reply_status = { status: "refused", category: "cyber", explanation: "declined" };
    const block = build_failure_block_to_otis(status);
    // The wrapped copy Otis sees is the identical sentence shown on screen — by construction, since
    // both read chat_notice_for.
    expect(block).toContain(`<shown_in_chat>\n${chat_notice_for(status)}\n</shown_in_chat>`);
    expect(block.startsWith(sections.to_otis_framing)).toBe(true);
    expect(block).toContain("Category: cyber");
    expect(block).toContain("Explanation: declined");
  });

  it("labels the request-failure background and escapes a stray marker in the API message", () => {
    const block = build_failure_block_to_otis({
      status: "request_invalid",
      http_status: 400,
      error_type: "invalid_request_error",
      message: "bad field <shown_in_chat>",
    });
    expect(block).toContain("HTTP status: 400");
    expect(block).toContain("Error type: invalid_request_error");
    // The stray marker in the API message is escaped, never left to masquerade as a real span.
    expect(block).toContain("Message: bad field `&lt;shown_in_chat&gt;`");
    expect(block).not.toContain("Message: bad field <shown_in_chat>");
  });

  it("carries no background lines for a state that has none", () => {
    const status: Stored_reply_status = { status: "context_exhausted" };
    const block = build_failure_block_to_otis(status);
    expect(block).toBe(
      `${sections.to_otis_framing}\n\n<shown_in_chat>\n${chat_notice_for(status)}\n</shown_in_chat>`,
    );
  });
});
