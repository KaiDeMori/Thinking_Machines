import { describe, it, expect, vi, beforeEach } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import type { APIError } from "@anthropic-ai/sdk";

import { build_call_model_request, call_model } from "@src/anthropic/call_model";
import { create_anthropic_client } from "@src/anthropic/anthropic_client_seam";
import { auxiliary_model, online_native_tools, otis_model } from "@src/anthropic/anthropic_models";
import type { Message } from "@src/anthropic/anthropic_types";
import { read_stored_api_key, write_stored_api_key } from "@src/storage/technical_config_storage";

vi.mock("@src/anthropic/anthropic_client_seam", async (import_original) => {
  const actual = await import_original<typeof import("@src/anthropic/anthropic_client_seam")>();
  return { ...actual, create_anthropic_client: vi.fn() };
});

const mocked_create_client = vi.mocked(create_anthropic_client);

describe("build_call_model_request", () => {
  it("joins the instruction and context into one user message", () => {
    const request = build_call_model_request({
      model: auxiliary_model,
      instruction: "Audit this statement.",
      context: "The tide comes in at noon.",
      max_tokens: 128,
    });
    expect(request.model).toBe(auxiliary_model);
    expect(request.max_tokens).toBe(128);
    expect(request.messages).toEqual([
      { role: "user", content: "Audit this statement.\n\nThe tide comes in at noon." },
    ]);
  });

  it("omits context, system, tools, output_config, and thinking entirely when none are given", () => {
    const request = build_call_model_request({
      model: auxiliary_model,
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
      model: auxiliary_model,
      instruction: "Audit this statement.",
      system: "You are terse.",
      max_tokens: 128,
    });
    expect(request.system).toBe("You are terse.");
  });

  it("attaches the native web_search and web_fetch tools when online", () => {
    const request = build_call_model_request({
      model: otis_model,
      online: true,
      instruction: "Verify this statement.",
      max_tokens: 128,
    });
    expect(request.tools).toEqual(online_native_tools);
  });

  it("carries a caller's custom tools alongside the online ones", () => {
    const custom_tool = {
      name: "note_a_fact",
      description: "note_a_fact",
      input_schema: { type: "object" as const, properties: {} },
    };
    const request = build_call_model_request({
      model: otis_model,
      online: true,
      instruction: "Verify this statement.",
      max_tokens: 128,
      tools: [custom_tool],
    });
    expect(request.tools).toEqual([...online_native_tools, custom_tool]);
  });

  it("stays offline by default, carrying no tools", () => {
    const request = build_call_model_request({
      model: otis_model,
      instruction: "Audit this statement.",
      max_tokens: 128,
    });
    expect(request.tools).toBeUndefined();
  });

  it("sets output_config.effort when effort is given", () => {
    const request = build_call_model_request({
      model: otis_model,
      instruction: "Audit this statement.",
      max_tokens: 128,
      effort: "high",
    });
    expect(request.output_config).toEqual({ effort: "high" });
  });

  it("sets output_config.format when output_format is given", () => {
    const schema = { type: "object", additionalProperties: false, properties: {}, required: [] };
    const request = build_call_model_request({
      model: auxiliary_model,
      instruction: "Audit this statement.",
      max_tokens: 128,
      output_format: { type: "json_schema", schema },
    });
    expect(request.output_config).toEqual({ format: { type: "json_schema", schema } });
  });

  it("combines effort and output_format into one output_config", () => {
    const schema = { type: "object", additionalProperties: false, properties: {}, required: [] };
    const request = build_call_model_request({
      model: otis_model,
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
      model: otis_model,
      instruction: "Audit this statement.",
      max_tokens: 128,
      thinking: "adaptive",
    });
    expect(request.thinking).toEqual({ type: "adaptive", display: "omitted" });
  });
});

describe("call_model — refusal detection", () => {
  function client_returning(message: Message): Anthropic {
    return { beta: { messages: { create: async () => message } } } as unknown as Anthropic;
  }

  it("resolves a stop_reason of 'refusal' to a refused outcome, not a ready message", async () => {
    const refusal = { stop_reason: "refusal", content: [] } as unknown as Message;
    mocked_create_client.mockReturnValue(client_returning(refusal));

    const outcome = await call_model("key", {
      model: auxiliary_model,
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
    } as unknown as Message;
    mocked_create_client.mockReturnValue(client_returning(refusal));

    const outcome = await call_model("key", {
      model: auxiliary_model,
      instruction: "Audit this statement.",
      max_tokens: 128,
    });

    expect(outcome).toEqual({ status: "refused", category: "cyber", explanation: "restricted category" });
  });

  it("resolves any other stop_reason to a ready message", async () => {
    const message = { stop_reason: "end_turn", content: [] } as unknown as Message;
    mocked_create_client.mockReturnValue(client_returning(message));

    const outcome = await call_model("key", {
      model: auxiliary_model,
      instruction: "Audit this statement.",
      max_tokens: 128,
    });

    expect(outcome).toEqual({ status: "message_ready", message });
  });
});

describe("call_model — a confirmed-invalid API key is removed", () => {
  function client_throwing(error: unknown): Anthropic {
    return { beta: { messages: { create: async () => { throw error; } } } } as unknown as Anthropic;
  }

  function api_error(status: number, message = "denied"): APIError {
    return new Anthropic.APIError(status, undefined, message, undefined, null);
  }

  beforeEach(() => {
    window.localStorage.clear();
    vi.spyOn(window, "alert").mockImplementation(() => {});
  });

  it("removes the stored API key and reports request_failed on an HTTP 401", async () => {
    write_stored_api_key("key");
    mocked_create_client.mockReturnValue(client_throwing(api_error(401)));

    const outcome = await call_model("key", {
      model: auxiliary_model,
      instruction: "Audit this statement.",
      max_tokens: 128,
    });

    expect(outcome.status).toBe("request_failed");
    expect(read_stored_api_key()).toBeNull();
  });

  it("leaves the stored API key unchanged and reports request_failed on an HTTP 403", async () => {
    write_stored_api_key("key");
    mocked_create_client.mockReturnValue(client_throwing(api_error(403)));

    const outcome = await call_model("key", {
      model: auxiliary_model,
      instruction: "Audit this statement.",
      max_tokens: 128,
    });

    expect(outcome.status).toBe("request_failed");
    expect(read_stored_api_key()).toBe("key");
  });
});
