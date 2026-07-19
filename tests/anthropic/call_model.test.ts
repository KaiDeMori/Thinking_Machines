import { describe, it, expect, vi } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";

import { build_call_model_request, call_model } from "@src/anthropic/call_model";
import { create_anthropic_client } from "@src/anthropic/anthropic_client_seam";

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const actual = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return { ...actual, create_anthropic_client: vi.fn() };
});

const mocked_create_client = vi.mocked(create_anthropic_client);

describe("build_call_model_request", () => {
  it("joins the instruction and context into one user message", () => {
    const request = build_call_model_request({
      model: "claude-haiku-4-5",
      instruction: "Audit this statement.",
      context: "The tide comes in at noon.",
      max_tokens: 128,
    });
    expect(request.model).toBe("claude-haiku-4-5");
    expect(request.max_tokens).toBe(128);
    expect(request.messages).toEqual([
      { role: "user", content: "Audit this statement.\n\nThe tide comes in at noon." },
    ]);
  });

  it("omits context, system, tools, output_config, and thinking entirely when none are given", () => {
    const request = build_call_model_request({
      model: "claude-haiku-4-5",
      instruction: "Audit this statement.",
      max_tokens: 128,
    });
    expect(request.messages).toEqual([{ role: "user", content: "Audit this statement." }]);
    expect(request.system).toBeUndefined();
    expect(request.tools).toBeUndefined();
    expect(request.output_config).toBeUndefined();
    expect(request.thinking).toBeUndefined();
  });

  it("carries the system prompt when given", () => {
    const request = build_call_model_request({
      model: "claude-haiku-4-5",
      instruction: "Audit this statement.",
      system: "You are terse.",
      max_tokens: 128,
    });
    expect(request.system).toBe("You are terse.");
  });

  it("attaches the native web_search and web_fetch tools when online", () => {
    const request = build_call_model_request({
      model: "claude-sonnet-5",
      online: true,
      instruction: "Verify this statement.",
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
    const request = build_call_model_request({
      model: "claude-sonnet-5",
      online: true,
      instruction: "Verify this statement.",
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
    const request = build_call_model_request({
      model: "claude-sonnet-5",
      instruction: "Audit this statement.",
      max_tokens: 128,
    });
    expect(request.tools).toBeUndefined();
  });

  it("sets output_config.effort when effort is given", () => {
    const request = build_call_model_request({
      model: "claude-sonnet-5",
      instruction: "Audit this statement.",
      max_tokens: 128,
      effort: "high",
    });
    expect(request.output_config).toEqual({ effort: "high" });
  });

  it("sets output_config.format when output_format is given", () => {
    const schema = { type: "object", additionalProperties: false, properties: {}, required: [] };
    const request = build_call_model_request({
      model: "claude-haiku-4-5",
      instruction: "Audit this statement.",
      max_tokens: 128,
      output_format: { type: "json_schema", schema },
    });
    expect(request.output_config).toEqual({ format: { type: "json_schema", schema } });
  });

  it("combines effort and output_format into one output_config", () => {
    const schema = { type: "object", additionalProperties: false, properties: {}, required: [] };
    const request = build_call_model_request({
      model: "claude-sonnet-5",
      instruction: "Audit this statement.",
      max_tokens: 128,
      effort: "high",
      output_format: { type: "json_schema", schema },
    });
    expect(request.output_config).toEqual({
      effort: "high",
      format: { type: "json_schema", schema },
    });
  });

  it("sets thinking when given", () => {
    const request = build_call_model_request({
      model: "claude-sonnet-5",
      instruction: "Audit this statement.",
      max_tokens: 128,
      thinking: "adaptive",
    });
    expect(request.thinking).toEqual({ type: "adaptive" });
  });
});

describe("call_model — refusal detection", () => {
  function client_returning(message: Anthropic.Message): Anthropic {
    return { messages: { create: async () => message } } as unknown as Anthropic;
  }

  it("resolves a stop_reason of 'refusal' to a refused outcome, not a ready message", async () => {
    const refusal = { stop_reason: "refusal", content: [] } as unknown as Anthropic.Message;
    mocked_create_client.mockReturnValue(client_returning(refusal));

    const outcome = await call_model("key", {
      model: "claude-haiku-4-5",
      instruction: "Audit this statement.",
      max_tokens: 128,
    });

    expect(outcome).toEqual({ status: "refused" });
  });

  it("carries category and explanation from stop_details on a refusal", async () => {
    const refusal = {
      stop_reason: "refusal",
      stop_details: { category: "cyber", explanation: "restricted category", type: "refusal" },
      content: [],
    } as unknown as Anthropic.Message;
    mocked_create_client.mockReturnValue(client_returning(refusal));

    const outcome = await call_model("key", {
      model: "claude-haiku-4-5",
      instruction: "Audit this statement.",
      max_tokens: 128,
    });

    expect(outcome).toEqual({ status: "refused", category: "cyber", explanation: "restricted category" });
  });

  it("resolves any other stop_reason to a ready message", async () => {
    const message = { stop_reason: "end_turn", content: [] } as unknown as Anthropic.Message;
    mocked_create_client.mockReturnValue(client_returning(message));

    const outcome = await call_model("key", {
      model: "claude-haiku-4-5",
      instruction: "Audit this statement.",
      max_tokens: 128,
    });

    expect(outcome).toEqual({ status: "message_ready", message });
  });
});
