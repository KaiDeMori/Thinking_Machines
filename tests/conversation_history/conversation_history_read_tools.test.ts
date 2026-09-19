import { describe, it, expect } from "vitest";

import type { Tool_use_block } from "@src/anthropic/anthropic_types";
import {
  conversation_history_read_tools,
  evaluate_conversation_history_read_tool,
  find_excerpts,
  search_result_cap,
} from "@src/conversation_history/conversation_history_read_tools";
import type { Conversation_history_snapshot } from "@src/conversation_history/conversation_history_snapshot";
import type { Stored_conversation_category } from "@src/storage/conversation_category_store";
import type { Stored_conversation, Stored_turn } from "@src/storage/conversation_store";

function call(name: string, input: Record<string, unknown> = {}): Tool_use_block {
  return { type: "tool_use", id: "t", name, input } as unknown as Tool_use_block;
}

function turn(user_prompt: string, reply_text: string): Stored_turn {
  return {
    turn_id: crypto.randomUUID(),
    intent_id: "discuss",
    user_prompt,
    turn_status: "complete",
    created_at: "2026-03-12T12:00:00.000Z",
    messages: [
      { role: "user", content: user_prompt },
      { role: "assistant", content: reply_text },
    ],
  };
}

function conversation(
  conversation_id: string,
  created_at: string,
  extra: Partial<Stored_conversation> = {},
): Stored_conversation {
  return {
    conversation_id,
    user_id: "u1",
    intent_id: "discuss",
    created_at,
    conversation_opening: { role: "user", content: "opening" },
    turns: [],
    ...extra,
  };
}

const physics: Stored_conversation_category = {
  category_id: "physics",
  user_id: "u1",
  name: "Physics",
  created_at: "2026-02-01T12:00:00.000Z",
};

const black_holes = conversation("black_holes", "2026-03-12T12:00:00.000Z", {
  category_id: "physics",
  title: "Black holes and what falls in",
  summary: "What crosses the event horizon.",
  turns: [turn("What is an event horizon?", "The boundary past which nothing returns, not even light.")],
});
const sea = conversation("sea", "2026-09-17T12:00:00.000Z", {
  turns: [turn("I keep thinking about the sea", "The sea has that effect. What draws you to it?")],
});
const active = conversation("active", "2026-09-18T12:00:00.000Z", {
  turns: [turn("This is the conversation in progress", "About the event horizon again?")],
});

const snapshot: Conversation_history_snapshot = {
  conversations: [active, sea, black_holes],
  categories: [physics],
  active_conversation_id: "active",
};

describe("conversation_history_read_tools — definitions", () => {
  it("defines the three read tools, all strict", () => {
    expect(conversation_history_read_tools.map((tool) => tool.name)).toEqual([
      "conversation_history_overview",
      "conversation_history_read",
      "conversation_history_search",
    ]);
    for (const tool of conversation_history_read_tools) expect(tool.strict).toBe(true);
  });
});

describe("conversation_history_read_tools — overview", () => {
  it("renders the shelf without the active conversation", () => {
    const result = evaluate_conversation_history_read_tool(snapshot, call("conversation_history_overview"));
    expect(result.is_error).toBe(false);
    expect(result.text).toContain("## Physics");
    expect(result.text).toContain("conversation_id: black_holes");
    expect(result.text).toContain("conversation_id: sea");
    expect(result.text).not.toContain("conversation_id: active");
  });
});

describe("conversation_history_read_tools — read", () => {
  it("returns the header and the abbreviated transcript of a previous conversation", () => {
    const result = evaluate_conversation_history_read_tool(
      snapshot,
      call("conversation_history_read", { conversation_id: "black_holes" }),
    );
    expect(result.is_error).toBe(false);
    expect(result.text).toBe(
      [
        "Date: 2026-03-12",
        "Title: Black holes and what falls in",
        "Category: Physics",
        "Summary: What crosses the event horizon.",
        "",
        "Person: What is an event horizon?",
        "Otis: The boundary past which nothing returns, not even light.",
      ].join("\n"),
    );
  });

  it("names an unsorted conversation's category as unsorted and skips the summary line", () => {
    const result = evaluate_conversation_history_read_tool(snapshot, call("conversation_history_read", { conversation_id: "sea" }));
    expect(result.text).toContain("Category: unsorted");
    expect(result.text).not.toContain("Summary:");
  });

  it("errors on a missing id, the active conversation, and an unknown id", () => {
    expect(evaluate_conversation_history_read_tool(snapshot, call("conversation_history_read", { conversation_id: " " })).is_error).toBe(true);
    const active_result = evaluate_conversation_history_read_tool(
      snapshot,
      call("conversation_history_read", { conversation_id: "active" }),
    );
    expect(active_result.is_error).toBe(true);
    expect(active_result.text).toContain("this very conversation");
    const unknown = evaluate_conversation_history_read_tool(snapshot, call("conversation_history_read", { conversation_id: "ghost" }));
    expect(unknown.is_error).toBe(true);
    expect(unknown.text).toContain("'ghost'");
  });
});

describe("conversation_history_read_tools — search", () => {
  it("requires a query", () => {
    expect(evaluate_conversation_history_read_tool(snapshot, call("conversation_history_search", { query: "  " })).is_error).toBe(true);
  });

  it("finds the phrase case-insensitively across previous conversations only, newest first, with excerpts", () => {
    const result = evaluate_conversation_history_read_tool(snapshot, call("conversation_history_search", { query: "EVENT horizon" }));
    expect(result.is_error).toBe(false);
    expect(result.text).toContain('1 conversation matches "EVENT horizon":');
    expect(result.text).toContain("- [2026-03-12] Black holes and what falls in · Physics · conversation_id: black_holes");
    expect(result.text).toContain("What crosses the event horizon.");
    expect(result.text).not.toContain("conversation_id: active");
  });

  it("lists the newest matching conversation first", () => {
    const result = evaluate_conversation_history_read_tool(snapshot, call("conversation_history_search", { query: "the" }));
    expect(result.text.indexOf("conversation_id: sea")).toBeLessThan(result.text.indexOf("conversation_id: black_holes"));
  });

  it("says when nothing matches", () => {
    const result = evaluate_conversation_history_read_tool(snapshot, call("conversation_history_search", { query: "volcano" }));
    expect(result.is_error).toBe(false);
    expect(result.text).toContain("Nothing in the previous conversations matches");
  });

  it("caps the listing and says so", () => {
    const many = Array.from({ length: search_result_cap + 5 }, (_, index) =>
      conversation(`c${index}`, `2026-01-${String((index % 28) + 1).padStart(2, "0")}T12:00:00.000Z`, {
        turns: [turn("the same phrase each time", "a reply")],
      }),
    );
    const result = evaluate_conversation_history_read_tool(
      { conversations: many, categories: [], active_conversation_id: "none" },
      call("conversation_history_search", { query: "same phrase" }),
    );
    expect(result.text).toContain(`${search_result_cap + 5} conversations match`);
    expect(result.text).toContain(`the ${search_result_cap} newest are listed`);
    expect(result.text.match(/conversation_id: /g)?.length).toBe(search_result_cap);
  });
});

describe("conversation_history_read_tools — find_excerpts", () => {
  const long_around_a_needle = `${"a".repeat(100)} needle ${"b".repeat(100)}`;

  it("cuts an excerpt around each match and marks the cuts", () => {
    const with_match = conversation("x", "2026-01-01T12:00:00.000Z", {
      turns: [turn(long_around_a_needle, "nothing here")],
    });
    const excerpts = find_excerpts(with_match, "needle");
    expect(excerpts).toHaveLength(1);
    expect(excerpts[0].startsWith("…")).toBe(true);
    expect(excerpts[0].endsWith("…")).toBe(true);
    expect(excerpts[0]).toContain("needle");
  });

  it("never repeats an excerpt that two texts of the conversation produce alike", () => {
    const echoed = conversation("x", "2026-01-01T12:00:00.000Z", {
      turns: [turn(long_around_a_needle, long_around_a_needle)],
    });
    expect(find_excerpts(echoed, "needle")).toHaveLength(1);
  });

  it("returns at most three excerpts per conversation", () => {
    const repeated = conversation("x", "2026-01-01T12:00:00.000Z", {
      turns: [turn("needle needle needle needle", "needle")],
    });
    expect(find_excerpts(repeated, "needle").length).toBeLessThanOrEqual(3);
  });
});
