import { describe, it, expect } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";

import {
  drive_tool_loop,
  type Tool_result_payload,
} from "@src/anthropic/anthropic_client_seam";

function tool_use_message(id: string, name: string, input: unknown): Anthropic.Message {
  return {
    stop_reason: "tool_use",
    content: [{ type: "tool_use", id, name, input }],
  } as unknown as Anthropic.Message;
}

function final_text_message(text: string): Anthropic.Message {
  return {
    stop_reason: "end_turn",
    content: [{ type: "text", text }],
  } as unknown as Anthropic.Message;
}

function scripted_creator(responses: Anthropic.Message[]) {
  const seen_messages: Anthropic.MessageParam[][] = [];
  let index = 0;
  const create_message = async (messages: Anthropic.MessageParam[]) => {
    seen_messages.push([...messages]);
    const response = responses[Math.min(index, responses.length - 1)];
    index += 1;
    return response;
  };
  return { create_message, seen_messages };
}

const start: Anthropic.MessageParam[] = [{ role: "user", content: "hello" }];

describe("drive_tool_loop", () => {
  it("returns the text on the first round when the model uses no tools", async () => {
    const { create_message } = scripted_creator([final_text_message("just talking")]);
    let dispatched = 0;
    const outcome = await drive_tool_loop(create_message, start, async () => {
      dispatched += 1;
      return { text: "", is_error: false };
    });
    expect(outcome).toEqual({ status: "reply_ready", reply_text: "just talking", entries: [] });
    expect(dispatched).toBe(0);
  });

  it("resolves reply_empty when the final message carries no text, naming the content blocks it did hold", async () => {
    const textless = {
      stop_reason: "end_turn",
      content: [{ type: "thinking", thinking: "…", signature: "s" }],
    } as unknown as Anthropic.Message;
    const { create_message } = scripted_creator([textless]);
    const outcome = await drive_tool_loop(create_message, start, async () => ({
      text: "",
      is_error: false,
    }));
    expect(outcome).toEqual({ status: "reply_empty", entries: [], content_block_types: ["thinking"] });
  });

  it("runs a requested tool, feeds the result back, and returns the final text", async () => {
    const { create_message, seen_messages } = scripted_creator([
      tool_use_message("t1", "notebook_write_page", { page_title: "the novel" }),
      final_text_message("noted, and here is my reply"),
    ]);
    const dispatched: Anthropic.ToolUseBlock[] = [];
    const outcome = await drive_tool_loop(create_message, start, async (tool_use) => {
      dispatched.push(tool_use);
      return { text: "Wrote 'the novel'.", is_error: false };
    });

    expect(outcome).toEqual({
      status: "reply_ready",
      reply_text: "noted, and here is my reply",
      entries: [],
    });
    expect(dispatched).toHaveLength(1);
    expect(dispatched[0].name).toBe("notebook_write_page");

    expect(seen_messages).toHaveLength(2);
    expect(seen_messages[0]).toEqual(start);
    const second_round = seen_messages[1];
    expect(second_round).toHaveLength(3);
    expect(second_round[1].role).toBe("assistant");
    const tool_result_turn = second_round[2];
    expect(tool_result_turn.role).toBe("user");
    const result_block = (tool_result_turn.content as Anthropic.ToolResultBlockParam[])[0];
    expect(result_block).toMatchObject({
      type: "tool_result",
      tool_use_id: "t1",
      content: "Wrote 'the novel'.",
      is_error: false,
    });
  });

  it("passes a tool error's is_error flag through to the model", async () => {
    const { create_message, seen_messages } = scripted_creator([
      tool_use_message("t9", "notebook_write_page", { page_title: "the novel" }),
      final_text_message("okay, I will create it first"),
    ]);
    const error_result: Tool_result_payload = {
      text: "No page titled 'the novel'. Create it first with notebook_create_page, then write.",
      is_error: true,
    };
    await drive_tool_loop(create_message, start, async () => error_result);

    const result_block = (seen_messages[1][2].content as Anthropic.ToolResultBlockParam[])[0];
    expect(result_block).toMatchObject({ tool_use_id: "t9", is_error: true, content: error_result.text });
  });

  it("collects a dispatch's attached entry, keyed by the tool's name and call input", async () => {
    const { create_message } = scripted_creator([
      tool_use_message("t1", "ruse_generator", { correct_statement: "The tide comes in at noon." }),
      final_text_message("here is a statement"),
    ]);
    const outcome = await drive_tool_loop(
      create_message,
      start,
      async () => ({ entry: { outcome: "ok", record: { faulty_statement: "faulty statement" } } }),
      () => "faulty statement",
    );
    expect(outcome).toEqual({
      status: "reply_ready",
      reply_text: "here is a statement",
      entries: [
        {
          tool_name: "ruse_generator",
          call_input: { correct_statement: "The tide comes in at noon." },
          result: { outcome: "ok", record: { faulty_statement: "faulty statement" } },
        },
      ],
    });
  });

  it("still collects an entry for a failed declared-tool call", async () => {
    const { create_message } = scripted_creator([
      tool_use_message("t1", "ruse_generator", { correct_statement: "wrong on purpose" }),
      final_text_message("let me try again"),
    ]);
    const outcome = await drive_tool_loop(
      create_message,
      start,
      async () => ({ entry: { outcome: "error", detail: "audit_input failed" } }),
      () => "That statement was not entirely true.",
    );
    expect(outcome.status).toBe("reply_ready");
    if (outcome.status !== "reply_ready") throw new Error("unreachable");
    expect(outcome.entries).toEqual([
      {
        tool_name: "ruse_generator",
        call_input: { correct_statement: "wrong on purpose" },
        result: { outcome: "error", detail: "audit_input failed" },
      },
    ]);
  });

  it("collects entries from two tool calls, in call order, whether in one round or across rounds", async () => {
    const { create_message } = scripted_creator([
      {
        stop_reason: "tool_use",
        content: [
          { type: "tool_use", id: "a1", name: "tool_a", input: { n: 1 } },
          { type: "tool_use", id: "a2", name: "tool_b", input: { n: 2 } },
        ],
      } as unknown as Anthropic.Message,
      tool_use_message("a3", "tool_c", { n: 3 }),
      final_text_message("done"),
    ]);
    const outcome = await drive_tool_loop(
      create_message,
      start,
      async (tool_use) => ({ entry: { outcome: "ok", record: { n: (tool_use.input as { n: number }).n } } }),
      () => "ok",
    );
    expect(outcome.status).toBe("reply_ready");
    if (outcome.status !== "reply_ready") throw new Error("unreachable");
    expect(outcome.entries.map((entry) => entry.tool_name)).toEqual(["tool_a", "tool_b", "tool_c"]);
    expect(outcome.entries.map((entry) => entry.result)).toEqual([
      { outcome: "ok", record: { n: 1 } },
      { outcome: "ok", record: { n: 2 } },
      { outcome: "ok", record: { n: 3 } },
    ]);
  });

  it("resumes a pause_turn by re-sending the assistant content with no new user message", async () => {
    const paused = {
      stop_reason: "pause_turn",
      content: [{ type: "text", text: "still searching…" }],
    } as unknown as Anthropic.Message;
    const { create_message, seen_messages } = scripted_creator([
      paused,
      final_text_message("here is what I found"),
    ]);
    let dispatched = 0;
    const outcome = await drive_tool_loop(create_message, start, async () => {
      dispatched += 1;
      return { text: "", is_error: false };
    });
    expect(outcome).toEqual({ status: "reply_ready", reply_text: "here is what I found", entries: [] });
    expect(dispatched).toBe(0);

    expect(seen_messages).toHaveLength(2);
    expect(seen_messages[0]).toEqual(start);
    const resend = seen_messages[1];
    expect(resend).toHaveLength(2);
    expect(resend[1]).toEqual({ role: "assistant", content: paused.content });
  });

  it("resolves tool_rounds_exhausted if the model never finishes using tools", async () => {
    const { create_message } = scripted_creator([
      tool_use_message("loop", "notebook_page_titles", {}),
    ]);
    let dispatched = 0;
    const outcome = await drive_tool_loop(create_message, start, async () => {
      dispatched += 1;
      return { text: "[]", is_error: false };
    });
    expect(outcome).toEqual({ status: "tool_rounds_exhausted", entries: [], round_limit: 10 });
    expect(dispatched).toBe(10);
  });

  it("resolves reply_truncated with the partial text and the output token count on a length-limit stop", async () => {
    const truncated = {
      stop_reason: "max_tokens",
      content: [{ type: "text", text: "as far as I got before the" }],
      usage: { output_tokens: 512 },
    } as unknown as Anthropic.Message;
    const { create_message } = scripted_creator([truncated]);
    const outcome = await drive_tool_loop(create_message, start, async () => ({ text: "", is_error: false }));
    expect(outcome).toEqual({
      status: "reply_truncated",
      reply_text: "as far as I got before the",
      entries: [],
      output_tokens: 512,
    });
  });

  it("resolves refused, carrying the provider's category and explanation", async () => {
    const refusal = {
      stop_reason: "refusal",
      content: [],
      stop_details: { type: "refusal", category: "cyber", explanation: "declined by policy" },
    } as unknown as Anthropic.Message;
    const { create_message } = scripted_creator([refusal]);
    const outcome = await drive_tool_loop(create_message, start, async () => ({ text: "", is_error: false }));
    expect(outcome).toEqual({
      status: "refused",
      entries: [],
      category: "cyber",
      explanation: "declined by policy",
    });
  });

  it("carries the entries already collected when a later round's request throws", async () => {
    let call = 0;
    const create_message = async (): Promise<Anthropic.Message> => {
      call += 1;
      if (call === 1) return tool_use_message("t1", "ruse_generator", { correct_statement: "x" });
      throw new Error("network died");
    };
    const outcome = await drive_tool_loop(
      create_message,
      start,
      async () => ({ entry: { outcome: "ok", record: { faulty_statement: "f" } } }),
      () => "f",
    );
    expect(outcome.status).toBe("request_unreachable");
    if (outcome.status !== "request_unreachable") throw new Error("unreachable");
    expect(outcome.message).toBe("network died");
    expect(outcome.entries).toEqual([
      {
        tool_name: "ruse_generator",
        call_input: { correct_statement: "x" },
        result: { outcome: "ok", record: { faulty_statement: "f" } },
      },
    ]);
  });
});
