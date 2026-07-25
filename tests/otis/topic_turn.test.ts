import { describe, it, expect } from "vitest";

import { drive_tool_loop, type Render_tool_entry } from "@src/anthropic/anthropic_client_seam";
import type {
  Message,
  Message_param,
  Tool_result_block_param,
  Tool_use_block_param,
} from "@src/anthropic/anthropic_types";
import type { Otis_user_context } from "@src/otis/otis_user_context";
import { person_information_heading } from "@src/storage/person_information_store";
import { build_failure_block_to_otis } from "@src/otis/system_notices";
import { build_conversation, compose_new_user_message, to_stored_reply_status } from "@src/otis/topic_turn";
import { render_entries_to_user, render_entry_to_otis } from "@src/otis/tool_entry_registry";
import type { Tool_entry_registry } from "@src/otis/tool_entry_registry";
import type { Stored_reply_status, Stored_turn } from "@src/storage/topic_store";

const empty_user_context: Otis_user_context = {
  person_information: null,
  notebook_page_titles: null,
  language_hint: null,
};

function tool_use_message(id: string, name: string, input: unknown): Message {
  return {
    stop_reason: "tool_use",
    content: [{ type: "tool_use", id, name, input }],
  } as unknown as Message;
}

function final_text_message(text: string): Message {
  return {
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

// Never exported from production code — proves the registry seam (build_conversation's third,
// defaulted parameter) without a test-only tool ever having an import path into shipped code.
const test_registry: Tool_entry_registry = {
  test_tool: {
    to_otis: (entry) =>
      entry.result.outcome === "ok"
        ? String((entry.result.record as { text: string }).text)
        : `Failed: ${entry.result.detail}`,
    to_user: (entry) =>
      entry.result.outcome === "ok"
        ? `Statement: ${(entry.result.record as { text: string }).text}`
        : null,
  },
};

// The same registry function the replay uses, injected into the live loop — the identity the
// substrate promises.
const render_test_entry: Render_tool_entry = (entry) => render_entry_to_otis(entry, test_registry);

function stored_turn(parts: { turn_id: string; user_prompt: string; otis_reply: string; tool_entries: Stored_turn["tool_entries"] }): Stored_turn {
  return {
    turn_id: parts.turn_id,
    intent_id: "discussion",
    user_prompt: parts.user_prompt,
    otis_reply: parts.otis_reply,
    turn_status: "complete",
    created_at: "2026-01-01T00:00:00.000Z",
    tool_entries: parts.tool_entries,
  };
}

describe("the tool-entry substrate — store, replay, and both renderings", () => {
  it("round-trips a successful declared-tool call through drive_tool_loop, build_conversation, and render_entries_to_user", async () => {
    const { create_message, seen_messages } = scripted_creator([
      tool_use_message("t1", "test_tool", { foo: "bar" }),
      final_text_message("here is my reply"),
    ]);
    const outcome = await drive_tool_loop(
      create_message,
      start,
      async () => ({ entry: { outcome: "ok", record: { text: "did the thing" } } }),
      render_test_entry,
    );
    expect(outcome.status).toBe("reply_ready");
    if (outcome.status !== "reply_ready") throw new Error("unreachable");

    // What the live loop actually sent the model in round 2.
    const live_tool_result = (seen_messages[1][2].content as Tool_result_block_param[])[0];
    expect(live_tool_result).toMatchObject({ content: "did the thing", is_error: false });

    const turn = stored_turn({
      turn_id: "turn-1",
      user_prompt: "Tell me something",
      otis_reply: outcome.reply_text,
      tool_entries: outcome.entries,
    });

    const conversation = [
      ...build_conversation([turn], test_registry),
      compose_new_user_message("next question", empty_user_context),
    ];
    expect(conversation).toEqual([
      { role: "user", content: "Tell me something" },
      {
        role: "assistant",
        content: [{ type: "tool_use", id: "turn-1_entry_0", name: "test_tool", input: { foo: "bar" } }],
      },
      {
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: "turn-1_entry_0",
            content: "did the thing",
            is_error: false,
          },
        ],
      },
      { role: "assistant", content: "here is my reply" },
      { role: "user", content: "next question" },
    ]);

    // Replay's reconstructed tool_result matches what the live loop actually sent.
    const replayed_tool_result = (conversation[2].content as Tool_result_block_param[])[0];
    expect(replayed_tool_result.content).toBe(live_tool_result.content);
    expect(replayed_tool_result.is_error).toBe(live_tool_result.is_error);

    expect(render_entries_to_user(turn.tool_entries ?? [], test_registry)).toEqual([
      "Statement: did the thing",
    ]);
  });

  it("persists an entry for a failed declared-tool call too, and its to_user renders as nothing", async () => {
    const { create_message } = scripted_creator([
      tool_use_message("t1", "test_tool", { foo: "wrong" }),
      final_text_message("let me try again"),
    ]);
    const outcome = await drive_tool_loop(
      create_message,
      start,
      async () => ({ entry: { outcome: "error", detail: "bad input" } }),
      render_test_entry,
    );
    expect(outcome.status).toBe("reply_ready");
    if (outcome.status !== "reply_ready") throw new Error("unreachable");
    expect(outcome.entries).toEqual([
      { tool_name: "test_tool", call_input: { foo: "wrong" }, result: { outcome: "error", detail: "bad input" } },
    ]);

    const turn = stored_turn({
      turn_id: "turn-2",
      user_prompt: "Tell me something else",
      otis_reply: outcome.reply_text,
      tool_entries: outcome.entries,
    });

    const conversation = [
      ...build_conversation([turn], test_registry),
      compose_new_user_message("next question", empty_user_context),
    ];
    const replayed_tool_result = (conversation[2].content as Tool_result_block_param[])[0];
    expect(replayed_tool_result).toMatchObject({
      tool_use_id: "turn-2_entry_0",
      content: "Failed: bad input",
      is_error: true,
    });

    expect(render_entries_to_user(turn.tool_entries ?? [], test_registry)).toEqual([]);
  });

  it("escapes stray shown_in_chat markers in the person's text, Otis's reply, and the new prompt — but not a replayed call input, the model's own bytes", () => {
    const open = "<shown_in_chat>";
    const escaped_open = "`&lt;shown_in_chat&gt;`";
    const turn = stored_turn({
      turn_id: "turn-4",
      user_prompt: `before ${open} after`,
      otis_reply: `reply ${open} tail`,
      tool_entries: [
        { tool_name: "test_tool", call_input: { note: open }, result: { outcome: "ok", record: { text: "clean" } } },
      ],
    });
    const conversation = [
      ...build_conversation([turn], test_registry),
      compose_new_user_message(`next ${open} prompt`, empty_user_context),
    ];

    expect(conversation[0]).toEqual({ role: "user", content: `before ${escaped_open} after` });
    const tool_use = (conversation[1].content as Tool_use_block_param[])[0];
    expect(tool_use.input).toEqual({ note: open });
    expect(conversation[3]).toEqual({ role: "assistant", content: `reply ${escaped_open} tail` });
    expect(conversation[4]).toEqual({ role: "user", content: `next ${escaped_open} prompt` });
  });

  it("omits tool entries entirely for a turn that declared none — today's production tools", () => {
    const turn = stored_turn({
      turn_id: "turn-3",
      user_prompt: "A plain question",
      otis_reply: "A plain reply",
      tool_entries: [],
    });
    const conversation = [
      ...build_conversation([turn], test_registry),
      compose_new_user_message("next question", empty_user_context),
    ];
    expect(conversation).toEqual([
      { role: "user", content: "A plain question" },
      { role: "assistant", content: "A plain reply" },
      { role: "user", content: "next question" },
    ]);
  });
});

function failure_turn(parts: {
  turn_id: string;
  user_prompt: string;
  otis_reply: string | null;
  resolved_status: Stored_reply_status;
  tool_entries?: Stored_turn["tool_entries"];
}): Stored_turn {
  return {
    turn_id: parts.turn_id,
    intent_id: "discussion",
    user_prompt: parts.user_prompt,
    otis_reply: parts.otis_reply,
    turn_status: "complete",
    created_at: "2026-01-01T00:00:00.000Z",
    tool_entries: parts.tool_entries ?? [],
    resolved_status: parts.resolved_status,
  };
}

describe("build_conversation — replaying a resolved failure turn to Otis", () => {
  it("projects the prompt, then the failure block in the assistant slot (no reply)", () => {
    const status: Stored_reply_status = { status: "refused", category: "cyber" };
    const turn = failure_turn({
      turn_id: "t-f",
      user_prompt: "Say something forbidden",
      otis_reply: null,
      resolved_status: status,
    });
    const conversation = [
      ...build_conversation([turn], test_registry),
      compose_new_user_message("next question", empty_user_context),
    ];
    expect(conversation).toEqual([
      { role: "user", content: "Say something forbidden" },
      { role: "assistant", content: build_failure_block_to_otis(status) },
      { role: "user", content: "next question" },
    ]);
  });

  it("keeps a truncation's partial reply ahead of the failure block", () => {
    const status: Stored_reply_status = { status: "reply_truncated", output_tokens: 4096 };
    const turn = failure_turn({
      turn_id: "t-t",
      user_prompt: "Explain everything",
      otis_reply: "As far as I got",
      resolved_status: status,
    });
    const conversation = [
      ...build_conversation([turn], test_registry),
      compose_new_user_message("go on", empty_user_context),
    ];
    expect(conversation).toEqual([
      { role: "user", content: "Explain everything" },
      { role: "assistant", content: `As far as I got\n\n${build_failure_block_to_otis(status)}` },
      { role: "user", content: "go on" },
    ]);
  });
});

describe("compose_new_user_message — the outgoing user message", () => {
  it("stays a plain string when nothing is known about the person yet", () => {
    expect(compose_new_user_message("Tell me about tides.", empty_user_context)).toEqual({
      role: "user",
      content: "Tell me about tides.",
    });
  });

  it("becomes a two-block message, context first, when the person is known", () => {
    const message = compose_new_user_message("Tell me about tides.", {
      person_information: "Likes first principles.",
      notebook_page_titles: ["the novel"],
      language_hint: "en-US",
    });
    expect(message.role).toBe("user");
    const blocks = message.content as { type: string; text: string }[];
    expect(blocks).toHaveLength(2);
    expect(blocks[0].type).toBe("text");
    expect(blocks[0].text).toContain(`# ${person_information_heading}`);
    expect(blocks[0].text).toContain("Likes first principles.");
    expect(blocks[0].text).toContain("the novel");
    expect(blocks[0].text).toContain("en-US");
    expect(blocks[1]).toEqual({ type: "text", text: "Tell me about tides." });
  });

  it("escapes a stray shown_in_chat marker in the prompt, inside the two-block form", () => {
    const open = "<shown_in_chat>";
    const escaped_open = "`&lt;shown_in_chat&gt;`";
    const message = compose_new_user_message(`before ${open} after`, {
      person_information: "Likes first principles.",
      notebook_page_titles: null,
      language_hint: null,
    });
    const blocks = message.content as { type: string; text: string }[];
    expect(blocks[1]).toEqual({ type: "text", text: `before ${escaped_open} after` });
  });
});

describe("to_stored_reply_status — outcome to persisted arm", () => {
  it("drops the entries, keeping the discriminant and payload", () => {
    expect(
      to_stored_reply_status({
        status: "tool_rounds_exhausted",
        entries: [],
        round_limit: 10,
        messages: [],
        message_id: "msg_1",
      }),
    ).toEqual({
      status: "tool_rounds_exhausted",
      round_limit: 10,
    });
  });

  it("maps a request failure and omits absent fields", () => {
    expect(
      to_stored_reply_status({
        status: "request_unreachable",
        entries: [],
        message: "offline",
        messages: [],
        message_id: null,
      }),
    ).toEqual({
      status: "request_unreachable",
      message: "offline",
    });
  });

  it("keeps only the present optional fields of a refusal", () => {
    expect(
      to_stored_reply_status({
        status: "refused",
        entries: [],
        category: "bio",
        messages: [],
        message_id: "msg_1",
      }),
    ).toEqual({
      status: "refused",
      category: "bio",
    });
  });
});
