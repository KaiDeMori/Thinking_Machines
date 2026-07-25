import { describe, it, expect, beforeEach } from "vitest";

import { interpret_single_shot_reply } from "@src/anthropic/anthropic_client_seam";
import type { Message } from "@src/anthropic/anthropic_types";
import { auxiliary_model, online_native_tools, otis_model } from "@src/anthropic/anthropic_models";
import { build_side_call_request, request_side_call } from "@src/anthropic/side_call";
import { write_stored_api_key } from "@src/storage/technical_config_storage";

describe("side_call — graceful degradation", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns null when no API key is stored", async () => {
    expect(
      await request_side_call({
        model: auxiliary_model,
        instruction: "Pick one important word.",
        max_tokens: 256,
      }),
    ).toBeNull();
  });
});

describe("interpret_single_shot_reply", () => {
  it("surfaces a refusal as its own outcome instead of folding it into reply text", () => {
    const refusal = {
      id: "msg_1",
      stop_reason: "refusal",
      content: [],
      stop_details: { type: "refusal", category: "cyber", explanation: "declined" },
    } as unknown as Message;
    expect(interpret_single_shot_reply(refusal)).toEqual({
      status: "refused",
      entries: [],
      category: "cyber",
      explanation: "declined",
      messages: [{ role: "assistant", content: refusal.content }],
      message_id: "msg_1",
    });
  });

  it("extracts the text of an ordinary reply", () => {
    const message = {
      id: "msg_1",
      stop_reason: "end_turn",
      content: [{ type: "text", text: "one word: tide" }],
    } as unknown as Message;
    expect(interpret_single_shot_reply(message)).toEqual({
      status: "reply_ready",
      reply_text: "one word: tide",
      entries: [],
      messages: [{ role: "assistant", content: message.content }],
      message_id: "msg_1",
    });
  });
});

describe("request_side_call — a refusal falls back to null", () => {
  beforeEach(() => {
    window.localStorage.clear();
    write_stored_api_key("test-key");
  });

  it("returns null when the model refuses, so the caller's own fallback engages", async () => {
    const reply = await request_side_call(
      { model: auxiliary_model, instruction: "Pick one important word.", max_tokens: 128 },
      async () => ({ status: "refused", entries: [], category: "cyber", messages: [], message_id: null }),
    );
    expect(reply).toBeNull();
  });

  it("returns the reply text when the side call succeeds", async () => {
    const reply = await request_side_call(
      { model: auxiliary_model, instruction: "Pick one important word.", max_tokens: 128 },
      async () => ({ status: "reply_ready", reply_text: "tide", entries: [], messages: [], message_id: "msg_1" }),
    );
    expect(reply).toBe("tide");
  });
});

describe("build_side_call_request", () => {
  it("joins the instruction and context into one user message", () => {
    const request = build_side_call_request({
      model: auxiliary_model,
      instruction: "Pick one important word.",
      context: "The tide comes in at noon.",
      max_tokens: 128,
    });
    expect(request.model).toBe(auxiliary_model);
    expect(request.max_tokens).toBe(128);
    expect(request.messages).toEqual([
      { role: "user", content: "Pick one important word.\n\nThe tide comes in at noon." },
    ]);
  });

  it("omits context, system, and tools entirely when none are given", () => {
    const request = build_side_call_request({
      model: auxiliary_model,
      instruction: "Pick one important word.",
      max_tokens: 128,
    });
    expect(request.messages).toEqual([{ role: "user", content: "Pick one important word." }]);
    expect(request.system).toBeUndefined();
    expect(request.tools).toBeUndefined();
  });

  it("carries the system prompt when given", () => {
    const request = build_side_call_request({
      model: auxiliary_model,
      instruction: "Pick one important word.",
      system: "You are terse.",
      max_tokens: 128,
    });
    expect(request.system).toBe("You are terse.");
  });

  it("attaches the native web_search and web_fetch tools when online", () => {
    const request = build_side_call_request({
      model: otis_model,
      online: true,
      instruction: "Find today's tide chart.",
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
    const request = build_side_call_request({
      model: otis_model,
      online: true,
      instruction: "Find today's tide chart.",
      max_tokens: 128,
      tools: [custom_tool],
    });
    expect(request.tools).toEqual([...online_native_tools, custom_tool]);
  });

  it("stays offline by default, carrying no tools", () => {
    const request = build_side_call_request({
      model: auxiliary_model,
      instruction: "Pick one important word.",
      max_tokens: 128,
    });
    expect(request.tools).toBeUndefined();
  });
});
