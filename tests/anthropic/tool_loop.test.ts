import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import type { APIError } from "@anthropic-ai/sdk";

import {
  drive_tool_loop,
  request_otis_reply,
  run_otis_tool_turn,
  verify_api_key_connection,
  type Tool_result_payload,
} from "@src/anthropic/anthropic_client_seam";
import type {
  Message,
  Message_create_params,
  Message_param,
  Tool_result_block_param,
  Tool_use_block,
} from "@src/anthropic/anthropic_types";
import { set_logging_enabled } from "@src/diagnostics/otis_log";
import { read_stored_api_key, write_stored_api_key } from "@src/storage/technical_config_storage";

const { create_mock, models_list_mock } = vi.hoisted(() => ({
  create_mock: vi.fn(),
  models_list_mock: vi.fn(),
}));
vi.mock("@anthropic-ai/sdk", async (import_original) => {
  const actual = await import_original<typeof import("@anthropic-ai/sdk")>();
  class Fake_anthropic {
    beta = { messages: { create: create_mock } };
    models = { list: models_list_mock };
  }
  // Anthropic.APIError is inherited through BaseAnthropic's prototype chain, not an own property, so the static side is chained rather than copied — classify_request_failure's instanceof check still works for tests that never touch this fake client's create call.
  Object.setPrototypeOf(Fake_anthropic, actual.default);
  return { ...actual, default: Fake_anthropic };
});

function tool_use_message(id: string, name: string, input: unknown): Message {
  return {
    id: "msg_1",
    stop_reason: "tool_use",
    content: [{ type: "tool_use", id, name, input }],
  } as unknown as Message;
}

function final_text_message(text: string): Message {
  return {
    id: "msg_1",
    stop_reason: "end_turn",
    content: [{ type: "text", text }],
  } as unknown as Message;
}

function scripted_creator(responses: Message[]) {
  const seen_messages: Message_param[][] = [];
  let index = 0;
  const create_message = async (messages: Message_param[]) => {
    seen_messages.push([...messages]);
    const response = responses[Math.min(index, responses.length - 1)];
    index += 1;
    return response;
  };
  return { create_message, seen_messages };
}

const start: Message_param[] = [{ role: "user", content: "hello" }];

describe("drive_tool_loop", () => {
  it("returns the text on the first round when the model uses no tools", async () => {
    const reply = final_text_message("just talking");
    const { create_message } = scripted_creator([reply]);
    let dispatched = 0;
    const outcome = await drive_tool_loop(create_message, start, async () => {
      dispatched += 1;
      return { text: "", is_error: false };
    });
    expect(outcome).toEqual({
      status: "reply_ready",
      reply_text: "just talking",
      entries: [],
      messages: [{ role: "assistant", content: reply.content }],
      message_id: "msg_1",
    });
    expect(dispatched).toBe(0);
  });

  it("resolves reply_empty when the final message carries no text, naming the content blocks it did hold", async () => {
    const textless = {
      id: "msg_1",
      stop_reason: "end_turn",
      content: [{ type: "thinking", thinking: "…", signature: "s" }],
    } as unknown as Message;
    const { create_message } = scripted_creator([textless]);
    const outcome = await drive_tool_loop(create_message, start, async () => ({
      text: "",
      is_error: false,
    }));
    expect(outcome).toEqual({
      status: "reply_empty",
      entries: [],
      content_block_types: ["thinking"],
      messages: [{ role: "assistant", content: textless.content }],
      message_id: "msg_1",
    });
  });

  it("runs a requested tool, feeds the result back, and returns the final text", async () => {
    const tool_call = tool_use_message("t1", "notebook_write_page", { page_title: "the novel" });
    const final_reply = final_text_message("noted, and here is my reply");
    const { create_message, seen_messages } = scripted_creator([tool_call, final_reply]);
    const dispatched: Tool_use_block[] = [];
    const outcome = await drive_tool_loop(create_message, start, async (tool_use) => {
      dispatched.push(tool_use);
      return { text: "Wrote 'the novel'.", is_error: false };
    });

    expect(outcome).toEqual({
      status: "reply_ready",
      reply_text: "noted, and here is my reply",
      entries: [],
      messages: [
        { role: "assistant", content: tool_call.content },
        {
          role: "user",
          content: [{ type: "tool_result", tool_use_id: "t1", content: "Wrote 'the novel'.", is_error: false }],
        },
        { role: "assistant", content: final_reply.content },
      ],
      message_id: "msg_1",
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
    const result_block = (tool_result_turn.content as Tool_result_block_param[])[0];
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

    const result_block = (seen_messages[1][2].content as Tool_result_block_param[])[0];
    expect(result_block).toMatchObject({ tool_use_id: "t9", is_error: true, content: error_result.text });
  });

  it("collects a dispatch's attached entry, keyed by the tool's name and call input", async () => {
    const tool_call = tool_use_message("t1", "ruse_generator", { correct_statement: "The tide comes in at noon." });
    const final_reply = final_text_message("here is a statement");
    const { create_message } = scripted_creator([tool_call, final_reply]);
    const outcome = await drive_tool_loop(create_message, start, async () => ({
      entry: { outcome: "ok", record: { faulty_statement: "faulty statement" } },
      text: "faulty statement",
      is_error: false,
    }));
    expect(outcome).toEqual({
      status: "reply_ready",
      reply_text: "here is a statement",
      entries: [
        {
          tool_name: "ruse_generator",
          tool_use_id: "t1",
          call_input: { correct_statement: "The tide comes in at noon." },
          result: { outcome: "ok", record: { faulty_statement: "faulty statement" } },
        },
      ],
      messages: [
        { role: "assistant", content: tool_call.content },
        {
          role: "user",
          content: [{ type: "tool_result", tool_use_id: "t1", content: "faulty statement", is_error: false }],
        },
        { role: "assistant", content: final_reply.content },
      ],
      message_id: "msg_1",
    });
  });

  it("still collects an entry for a failed declared-tool call", async () => {
    const { create_message } = scripted_creator([
      tool_use_message("t1", "ruse_generator", { correct_statement: "wrong on purpose" }),
      final_text_message("let me try again"),
    ]);
    const outcome = await drive_tool_loop(create_message, start, async () => ({
      entry: { outcome: "error", detail: "audit_input failed" },
      text: "That statement was not entirely true.",
      is_error: true,
    }));
    expect(outcome.status).toBe("reply_ready");
    if (outcome.status !== "reply_ready") throw new Error("unreachable");
    expect(outcome.entries).toEqual([
      {
        tool_name: "ruse_generator",
        tool_use_id: "t1",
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
      } as unknown as Message,
      tool_use_message("a3", "tool_c", { n: 3 }),
      final_text_message("done"),
    ]);
    const outcome = await drive_tool_loop(create_message, start, async (tool_use) => ({
      entry: { outcome: "ok", record: { n: (tool_use.input as { n: number }).n } },
      text: "ok",
      is_error: false,
    }));
    expect(outcome.status).toBe("reply_ready");
    if (outcome.status !== "reply_ready") throw new Error("unreachable");
    expect(outcome.entries.map((entry) => entry.tool_name)).toEqual(["tool_a", "tool_b", "tool_c"]);
    expect(outcome.entries.map((entry) => entry.tool_use_id)).toEqual(["a1", "a2", "a3"]);
    expect(outcome.entries.map((entry) => entry.result)).toEqual([
      { outcome: "ok", record: { n: 1 } },
      { outcome: "ok", record: { n: 2 } },
      { outcome: "ok", record: { n: 3 } },
    ]);
  });

  it("resumes a pause_turn by re-sending the assistant content with no new user message", async () => {
    const paused = {
      id: "msg_paused",
      stop_reason: "pause_turn",
      content: [{ type: "text", text: "still searching…" }],
    } as unknown as Message;
    const final_reply = final_text_message("here is what I found");
    const { create_message, seen_messages } = scripted_creator([paused, final_reply]);
    let dispatched = 0;
    const outcome = await drive_tool_loop(create_message, start, async () => {
      dispatched += 1;
      return { text: "", is_error: false };
    });
    expect(outcome).toEqual({
      status: "reply_ready",
      reply_text: "here is what I found",
      entries: [],
      messages: [
        { role: "assistant", content: paused.content },
        { role: "assistant", content: final_reply.content },
      ],
      message_id: "msg_1",
    });
    expect(dispatched).toBe(0);

    expect(seen_messages).toHaveLength(2);
    expect(seen_messages[0]).toEqual(start);
    const resend = seen_messages[1];
    expect(resend).toHaveLength(2);
    expect(resend[1]).toEqual({ role: "assistant", content: paused.content });
  });

  it("resolves tool_rounds_exhausted if the model never finishes using tools, dispatching one fewer round than the limit", async () => {
    const looping_call = tool_use_message("loop", "notebook_page_titles", {});
    const { create_message } = scripted_creator([looping_call]);
    let dispatched = 0;
    const outcome = await drive_tool_loop(create_message, start, async () => {
      dispatched += 1;
      return { text: "[]", is_error: false };
    });
    expect(outcome.status).toBe("tool_rounds_exhausted");
    if (outcome.status !== "tool_rounds_exhausted") throw new Error("unreachable");
    expect(outcome.entries).toEqual([]);
    expect(outcome.round_limit).toBe(10);
    // The 10th and final round captures the request instead of dispatching it — see the dedicated test below.
    expect(dispatched).toBe(9);
  });

  it("captures the final round's tool_use as synthetic errors instead of dispatching, so the stored transcript never carries an unpaired tool_use", async () => {
    const early_rounds = Array.from({ length: 9 }, (_, round) =>
      tool_use_message(`early-${round}`, "notebook_page_titles", {}),
    );
    const final_round = {
      stop_reason: "tool_use",
      content: [
        { type: "tool_use", id: "final-a", name: "notebook_page_titles", input: {} },
        { type: "tool_use", id: "final-b", name: "notebook_read_page", input: { page_title: "x" } },
      ],
    } as unknown as Message;
    const { create_message } = scripted_creator([...early_rounds, final_round]);
    const dispatched_ids: string[] = [];
    const outcome = await drive_tool_loop(create_message, start, async (tool_use) => {
      dispatched_ids.push(tool_use.id);
      return { text: "[]", is_error: false };
    });

    expect(dispatched_ids).toHaveLength(9);
    expect(dispatched_ids).not.toContain("final-a");
    expect(dispatched_ids).not.toContain("final-b");

    expect(outcome.status).toBe("tool_rounds_exhausted");
    if (outcome.status !== "tool_rounds_exhausted") throw new Error("unreachable");
    const closing_messages = outcome.messages.slice(-2);
    expect(closing_messages[0]).toEqual({ role: "assistant", content: final_round.content });
    expect(closing_messages[1]).toEqual({
      role: "user",
      content: [
        {
          type: "tool_result",
          tool_use_id: "final-a",
          content: "Tool round limit reached before this call could run.",
          is_error: true,
        },
        {
          type: "tool_result",
          tool_use_id: "final-b",
          content: "Tool round limit reached before this call could run.",
          is_error: true,
        },
      ],
    });
  });

  it("resolves reply_truncated with the partial text and the output token count on a length-limit stop", async () => {
    const truncated = {
      id: "msg_1",
      stop_reason: "max_tokens",
      content: [{ type: "text", text: "as far as I got before the" }],
      usage: { output_tokens: 512 },
    } as unknown as Message;
    const { create_message } = scripted_creator([truncated]);
    const outcome = await drive_tool_loop(create_message, start, async () => ({ text: "", is_error: false }));
    expect(outcome).toEqual({
      status: "reply_truncated",
      reply_text: "as far as I got before the",
      entries: [],
      output_tokens: 512,
      messages: [{ role: "assistant", content: truncated.content }],
      message_id: "msg_1",
    });
  });

  it("resolves refused, carrying the provider's category and explanation", async () => {
    const refusal = {
      id: "msg_1",
      stop_reason: "refusal",
      content: [],
      stop_details: { type: "refusal", category: "cyber", explanation: "declined by policy" },
    } as unknown as Message;
    const { create_message } = scripted_creator([refusal]);
    const outcome = await drive_tool_loop(create_message, start, async () => ({ text: "", is_error: false }));
    expect(outcome).toEqual({
      status: "refused",
      entries: [],
      category: "cyber",
      explanation: "declined by policy",
      messages: [{ role: "assistant", content: refusal.content }],
      message_id: "msg_1",
    });
  });

  it("carries the entries already collected when a later round's request throws, with no messages contributed", async () => {
    let call = 0;
    const create_message = async (): Promise<Message> => {
      call += 1;
      if (call === 1) return tool_use_message("t1", "ruse_generator", { correct_statement: "x" });
      throw new Error("network died");
    };
    const outcome = await drive_tool_loop(create_message, start, async () => ({
      entry: { outcome: "ok", record: { faulty_statement: "f" } },
      text: "f",
      is_error: false,
    }));
    expect(outcome.status).toBe("request_unreachable");
    if (outcome.status !== "request_unreachable") throw new Error("unreachable");
    expect(outcome.message).toBe("network died");
    expect(outcome.entries).toEqual([
      {
        tool_name: "ruse_generator",
        tool_use_id: "t1",
        call_input: { correct_statement: "x" },
        result: { outcome: "ok", record: { faulty_statement: "f" } },
      },
    ]);
    expect(outcome.messages).toEqual([]);
  });
});

describe("run_otis_tool_turn — the input_transformations console line", () => {
  const request = {
    model: "claude-fable-5-1",
    max_tokens: 128,
    messages: [{ role: "user", content: "hello" }],
  } as unknown as Message_create_params;

  beforeEach(() => {
    create_mock.mockReset();
    set_logging_enabled(true);
  });

  afterEach(() => {
    set_logging_enabled(false);
  });

  it("logs a line when a response carries a non-empty input_transformations array", async () => {
    const warn_spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    create_mock.mockResolvedValue({
      id: "msg_1",
      stop_reason: "end_turn",
      content: [{ type: "text", text: "an answer" }],
      input_transformations: [
        { type: "thinking_dropped", path: "messages.2.content.0", reason: "prefix_binding_mismatch" },
      ],
    } as unknown as Message);

    await run_otis_tool_turn("key", request, async () => ({ text: "", is_error: false }));

    expect(warn_spy).toHaveBeenCalled();
    warn_spy.mockRestore();
  });

  it("logs nothing when the array is empty", async () => {
    const warn_spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    create_mock.mockResolvedValue({
      id: "msg_1",
      stop_reason: "end_turn",
      content: [{ type: "text", text: "an answer" }],
      input_transformations: [],
    } as unknown as Message);

    await run_otis_tool_turn("key", request, async () => ({ text: "", is_error: false }));

    expect(warn_spy).not.toHaveBeenCalled();
    warn_spy.mockRestore();
  });

  it("logs nothing when the field is absent", async () => {
    const warn_spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    create_mock.mockResolvedValue({
      id: "msg_1",
      stop_reason: "end_turn",
      content: [{ type: "text", text: "an answer" }],
    } as unknown as Message);

    await run_otis_tool_turn("key", request, async () => ({ text: "", is_error: false }));

    expect(warn_spy).not.toHaveBeenCalled();
    warn_spy.mockRestore();
  });
});

function api_error(status: number | undefined, message = "denied"): APIError {
  return new Anthropic.APIError(status, undefined, message, undefined, null);
}

describe("anthropic_client_seam — a confirmed-invalid API key is removed", () => {
  const request = {
    model: "claude-fable-5-1",
    max_tokens: 128,
    messages: [{ role: "user", content: "hello" }],
  } as unknown as Message_create_params;

  beforeEach(() => {
    create_mock.mockReset();
    models_list_mock.mockReset();
    window.localStorage.clear();
    vi.spyOn(window, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("request_otis_reply removes the stored API key and reports access_rejected on an HTTP 401 the SDK request throws", async () => {
    write_stored_api_key("test-key");
    create_mock.mockRejectedValueOnce(api_error(401));

    const outcome = await request_otis_reply("test-key", request);

    expect(outcome.status).toBe("access_rejected");
    if (outcome.status !== "access_rejected") throw new Error("unreachable");
    expect(outcome.http_status).toBe(401);
    expect(read_stored_api_key()).toBeNull();
  });

  it("run_otis_tool_turn removes the stored API key and reports access_rejected on an HTTP 401 in the first round", async () => {
    write_stored_api_key("test-key");
    create_mock.mockRejectedValueOnce(api_error(401));

    const outcome = await run_otis_tool_turn("test-key", request, async () => ({ text: "", is_error: false }));

    expect(outcome.status).toBe("access_rejected");
    if (outcome.status !== "access_rejected") throw new Error("unreachable");
    expect(outcome.http_status).toBe(401);
    expect(read_stored_api_key()).toBeNull();
  });

  it("verify_api_key_connection leaves the stored key untouched and alerts nothing when the model listing throws HTTP 401", async () => {
    write_stored_api_key("test-key");
    models_list_mock.mockImplementation(() => {
      throw api_error(401);
    });

    const outcome = await verify_api_key_connection("test-key");

    expect(outcome).toEqual({ status: "invalid_api_key" });
    expect(read_stored_api_key()).toBe("test-key");
    expect(window.alert).not.toHaveBeenCalled();
  });
});
