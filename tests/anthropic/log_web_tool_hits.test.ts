import { describe, it, expect } from "vitest";

import { format_web_tool_line } from "@src/anthropic/log_web_tool_hits";
import type { Message } from "@src/anthropic/anthropic_types";

function content(blocks: unknown[]): Message["content"] {
  return blocks as Message["content"];
}

describe("log_web_tool_hits — format_web_tool_line", () => {
  it("returns null when the response carries no web tool blocks", () => {
    expect(format_web_tool_line(content([{ type: "text", text: "hi" }]))).toBeNull();
  });

  it("sums search results into a hit count", () => {
    const line = format_web_tool_line(
      content([
        {
          type: "web_search_tool_result",
          content: [
            { type: "web_search_result", title: "A", url: "https://a.example", page_age: null, encrypted_content: "x" },
            { type: "web_search_result", title: "B", url: "https://b.example", page_age: null, encrypted_content: "x" },
          ],
        },
      ]),
    );
    expect(line).toBe("[web_tools] web_search: 2 hits");
  });

  it("surfaces a search error variant", () => {
    const line = format_web_tool_line(
      content([
        { type: "web_search_tool_result", content: { type: "web_search_tool_result_error", error_code: "max_uses_exceeded" } },
      ]),
    );
    expect(line).toBe("[web_tools] web_search: ✗ max_uses_exceeded");
  });

  it("shows the fetched title and url", () => {
    const line = format_web_tool_line(
      content([
        {
          type: "web_fetch_tool_result",
          content: {
            type: "web_fetch_result",
            url: "https://docs.claude.com/en/api",
            retrieved_at: null,
            content: { type: "document", title: "Claude API — Anthropic", citations: null, source: {} },
          },
        },
      ]),
    );
    expect(line).toBe('[web_tools] web_fetch: "Claude API — Anthropic" — https://docs.claude.com/en/api');
  });

  it("falls back to the url when a fetched document has no title", () => {
    const line = format_web_tool_line(
      content([
        {
          type: "web_fetch_tool_result",
          content: {
            type: "web_fetch_result",
            url: "https://docs.claude.com/en/api",
            retrieved_at: null,
            content: { type: "document", title: null, citations: null, source: {} },
          },
        },
      ]),
    );
    expect(line).toBe('[web_tools] web_fetch: "https://docs.claude.com/en/api" — https://docs.claude.com/en/api');
  });

  it("surfaces a fetch error variant", () => {
    const line = format_web_tool_line(
      content([
        { type: "web_fetch_tool_result", content: { type: "web_fetch_tool_result_error", error_code: "url_not_accessible" } },
      ]),
    );
    expect(line).toBe("[web_tools] web_fetch: ✗ url_not_accessible");
  });

  it("joins search and fetch segments when both appear in one response", () => {
    const line = format_web_tool_line(
      content([
        {
          type: "web_search_tool_result",
          content: [{ type: "web_search_result", title: "A", url: "https://a.example", page_age: null, encrypted_content: "x" }],
        },
        {
          type: "web_fetch_tool_result",
          content: { type: "web_fetch_tool_result_error", error_code: "url_not_accessible" },
        },
      ]),
    );
    expect(line).toBe("[web_tools] web_search: 1 hits · web_fetch: ✗ url_not_accessible");
  });
});
