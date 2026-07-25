import { describe, it, expect } from "vitest";

import type { Otis_reply_outcome } from "@src/anthropic/anthropic_client_seam";
import type { Message_param } from "@src/anthropic/anthropic_types";
import type { Otis_user_context } from "@src/otis/otis_user_context";
import { person_information_heading } from "@src/storage/person_information_store";
import {
  compose_new_user_message,
  compose_turn_transcript,
  replayed_prefix_from_turns,
  reply_text_of_transcript,
  to_stored_reply_status,
  tool_use_ids_in_transcript_order,
} from "@src/otis/topic_turn";
import type { Stored_turn } from "@src/storage/topic_store";

const empty_user_context: Otis_user_context = {
  person_information: null,
  notebook_page_titles: null,
  language_hint: null,
};

function turn_with_messages(turn_id: string, messages: Message_param[]): Stored_turn {
  return {
    turn_id,
    intent_id: "discussion",
    user_prompt: "irrelevant to replay — the stored transcript is what replays",
    turn_status: "complete",
    created_at: "2026-01-01T00:00:00.000Z",
    messages,
  };
}

describe("replayed_prefix_from_turns — replay is concatenation, nothing rebuilt", () => {
  it("concatenates each prior turn's stored transcript in order, tool round-trips included", () => {
    const turn_a = turn_with_messages("a", [
      { role: "user", content: "first question" },
      { role: "assistant", content: "first reply" },
    ]);
    const turn_b = turn_with_messages("b", [
      { role: "user", content: "second question" },
      {
        role: "assistant",
        content: [{ type: "tool_use", id: "toolu_1", name: "some_tool", input: { note: "hi" } }],
      },
      {
        role: "user",
        content: [{ type: "tool_result", tool_use_id: "toolu_1", content: "result", is_error: false }],
      },
      { role: "assistant", content: "second reply" },
    ]);

    expect(replayed_prefix_from_turns([turn_a, turn_b])).toEqual([
      ...(turn_a.messages ?? []),
      ...(turn_b.messages ?? []),
    ]);
  });

  it("drops a turn with an empty stored transcript for free — a request failure that exchanged nothing", () => {
    const turn_a = turn_with_messages("a", [
      { role: "user", content: "question" },
      { role: "assistant", content: "reply" },
    ]);
    const failed_turn = turn_with_messages("b", []);
    const turn_c = turn_with_messages("c", [
      { role: "user", content: "another question" },
      { role: "assistant", content: "another reply" },
    ]);

    expect(replayed_prefix_from_turns([turn_a, failed_turn, turn_c])).toEqual([
      ...(turn_a.messages ?? []),
      ...(turn_c.messages ?? []),
    ]);
  });
});

describe("compose_turn_transcript — what a turn stores", () => {
  const new_user_message: Message_param = { role: "user", content: "a question" };

  it("prepends new_user_message ahead of the outcome's own contribution when a response came back", () => {
    const outcome: Otis_reply_outcome = {
      status: "reply_ready",
      reply_text: "an answer",
      entries: [],
      messages: [{ role: "assistant", content: "an answer" }],
      message_id: "msg_1",
    };
    expect(compose_turn_transcript(new_user_message, outcome)).toEqual([
      new_user_message,
      { role: "assistant", content: "an answer" },
    ]);
  });

  it("carries the synthetic closing tool_result along on a tool_rounds_exhausted outcome", () => {
    const outcome: Otis_reply_outcome = {
      status: "tool_rounds_exhausted",
      entries: [],
      round_limit: 10,
      message_id: "msg_2",
      messages: [
        { role: "assistant", content: [{ type: "tool_use", id: "toolu_9", name: "x", input: {} }] },
        {
          role: "user",
          content: [
            {
              type: "tool_result",
              tool_use_id: "toolu_9",
              content: "Tool round limit reached before this call could run.",
              is_error: true,
            },
          ],
        },
      ],
    };
    expect(compose_turn_transcript(new_user_message, outcome)).toEqual([
      new_user_message,
      ...outcome.messages,
    ]);
  });

  it("stores an empty transcript for every request-failure status — no response came back", () => {
    const statuses: Array<Otis_reply_outcome["status"]> = [
      "request_unreachable",
      "access_rejected",
      "provider_transient",
      "request_invalid",
    ];
    for (const status of statuses) {
      const outcome = {
        status,
        entries: [],
        messages: [],
        message_id: null,
        message: "failed before any response",
      } as Otis_reply_outcome;
      expect(compose_turn_transcript(new_user_message, outcome)).toEqual([]);
    }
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

describe("reply_text_of_transcript — what the UI shows as Otis's reply", () => {
  it("returns an empty string for an empty transcript", () => {
    expect(reply_text_of_transcript([])).toBe("");
  });

  it("joins the text blocks of the closing assistant message", () => {
    const messages: Message_param[] = [
      { role: "user", content: "a question" },
      {
        role: "assistant",
        content: [
          { type: "text", text: "first part." },
          { type: "text", text: "second part." },
        ],
      },
    ];
    expect(reply_text_of_transcript(messages)).toBe("first part.\nsecond part.");
  });

  it("skips thinking and tool_use blocks in the closing message", () => {
    const messages: Message_param[] = [
      { role: "user", content: "a question" },
      {
        role: "assistant",
        content: [
          { type: "thinking", thinking: "reasoning about it", signature: "sig" },
          { type: "text", text: "the answer." },
          { type: "tool_use", id: "toolu_1", name: "some_tool", input: {} },
        ],
      },
    ];
    expect(reply_text_of_transcript(messages)).toBe("the answer.");
  });

  it("finds the last assistant message, not the transcript's last element", () => {
    const messages: Message_param[] = [
      { role: "user", content: "a question" },
      { role: "assistant", content: [{ type: "tool_use", id: "toolu_9", name: "x", input: {} }] },
      {
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: "toolu_9",
            content: "Tool round limit reached before this call could run.",
            is_error: true,
          },
        ],
      },
    ];
    expect(reply_text_of_transcript(messages)).toBe("");
  });
});

describe("tool_use_ids_in_transcript_order — call order, not storage order", () => {
  it("returns no ids for a transcript with no tool calls", () => {
    expect(
      tool_use_ids_in_transcript_order([
        { role: "user", content: "a question" },
        { role: "assistant", content: "an answer" },
      ]),
    ).toEqual([]);
  });

  it("collects tool_use ids across rounds in appearance order", () => {
    const messages: Message_param[] = [
      { role: "user", content: "a question" },
      {
        role: "assistant",
        content: [
          { type: "tool_use", id: "toolu_2", name: "b", input: {} },
          { type: "tool_use", id: "toolu_1", name: "a", input: {} },
        ],
      },
      {
        role: "user",
        content: [
          { type: "tool_result", tool_use_id: "toolu_2", content: "result b", is_error: false },
          { type: "tool_result", tool_use_id: "toolu_1", content: "result a", is_error: false },
        ],
      },
      {
        role: "assistant",
        content: [{ type: "tool_use", id: "toolu_3", name: "c", input: {} }],
      },
      {
        role: "user",
        content: [{ type: "tool_result", tool_use_id: "toolu_3", content: "result c", is_error: false }],
      },
      { role: "assistant", content: "done" },
    ];
    expect(tool_use_ids_in_transcript_order(messages)).toEqual(["toolu_2", "toolu_1", "toolu_3"]);
  });
});
