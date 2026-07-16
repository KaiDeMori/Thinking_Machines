import { describe, it, expect, beforeEach } from "vitest";

import { build_side_call_request, request_side_call } from "@src/anthropic/side_call";

describe("side_call — graceful degradation", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns null when no API key is stored", async () => {
    expect(
      await request_side_call({
        model: "claude-haiku-4-5",
        instruction: "Pick one important word.",
        max_tokens: 256,
      }),
    ).toBeNull();
  });
});

describe("build_side_call_request", () => {
  it("joins the instruction and context into one user message", () => {
    const request = build_side_call_request({
      model: "claude-haiku-4-5",
      instruction: "Pick one important word.",
      context: "The tide comes in at noon.",
      max_tokens: 128,
    });
    expect(request.model).toBe("claude-haiku-4-5");
    expect(request.max_tokens).toBe(128);
    expect(request.messages).toEqual([
      { role: "user", content: "Pick one important word.\n\nThe tide comes in at noon." },
    ]);
  });

  it("omits context, system, and tools entirely when none are given", () => {
    const request = build_side_call_request({
      model: "claude-haiku-4-5",
      instruction: "Pick one important word.",
      max_tokens: 128,
    });
    expect(request.messages).toEqual([{ role: "user", content: "Pick one important word." }]);
    expect(request.system).toBeUndefined();
    expect(request.tools).toBeUndefined();
  });

  it("carries the system prompt when given", () => {
    const request = build_side_call_request({
      model: "claude-haiku-4-5",
      instruction: "Pick one important word.",
      system: "You are terse.",
      max_tokens: 128,
    });
    expect(request.system).toBe("You are terse.");
  });

  it("attaches the native web_search and web_fetch tools when online", () => {
    const request = build_side_call_request({
      model: "claude-sonnet-5",
      online: true,
      instruction: "Find today's tide chart.",
      max_tokens: 128,
    });
    expect(request.tools).toEqual([
      { name: "web_search", type: "web_search_20260209" },
      { name: "web_fetch", type: "web_fetch_20260209" },
    ]);
  });

  it("carries a caller's custom tools alongside the online ones", () => {
    const custom_tool = {
      name: "note_a_fact",
      description: "note_a_fact",
      input_schema: { type: "object" as const, properties: {} },
    };
    const request = build_side_call_request({
      model: "claude-sonnet-5",
      online: true,
      instruction: "Find today's tide chart.",
      max_tokens: 128,
      tools: [custom_tool],
    });
    expect(request.tools).toEqual([
      { name: "web_search", type: "web_search_20260209" },
      { name: "web_fetch", type: "web_fetch_20260209" },
      custom_tool,
    ]);
  });

  it("stays offline by default, carrying no tools", () => {
    const request = build_side_call_request({
      model: "claude-haiku-4-5",
      instruction: "Pick one important word.",
      max_tokens: 128,
    });
    expect(request.tools).toBeUndefined();
  });
});
