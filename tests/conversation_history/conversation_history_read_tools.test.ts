import { describe, it, expect } from "vitest";

import type { Tool_use_block } from "@src/anthropic/anthropic_types";
import {
  build_search_matcher,
  conversation_history_read_tools,
  evaluate_conversation_history_read_tool,
  match_conversation,
  search_modes,
  search_result_cap,
} from "@src/conversation_history/conversation_history_read_tools";
import type { Conversation_history_snapshot } from "@src/conversation_history/conversation_history_snapshot";
import type { Stored_conversation_category } from "@src/storage/conversation_category_store";
import type { Stored_conversation, Stored_turn } from "@src/storage/conversation_store";

function call(name: string, input: Record<string, unknown> = {}): Tool_use_block {
  return { type: "tool_use", id: "t", name, input } as unknown as Tool_use_block;
}

function search(input: Record<string, unknown>, given_snapshot: Conversation_history_snapshot = snapshot) {
  return evaluate_conversation_history_read_tool(given_snapshot, call("conversation_history_search", input));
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

function only_conversation(conversation_to_search: Stored_conversation): Conversation_history_snapshot {
  return { conversations: [conversation_to_search], categories: [], active_conversation_id: "none" };
}

describe("conversation_history_read_tools — definitions", () => {
  it("defines the three read tools, all strict", () => {
    expect(conversation_history_read_tools.map((tool) => tool.name)).toEqual([
      "conversation_history_overview",
      "conversation_history_read",
      "conversation_history_search",
    ]);
    for (const tool of conversation_history_read_tools) expect(tool.strict).toBe(true);
  });

  it("requires query, mode, and case_sensitive on the search tool, and restricts mode to the four search modes", () => {
    const search_tool = conversation_history_read_tools[2];
    expect(search_tool.input_schema.required).toEqual(["query", "mode", "case_sensitive"]);
    const properties = search_tool.input_schema.properties as { mode: { enum: readonly string[] } };
    expect(properties.mode.enum).toEqual(search_modes);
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

describe("conversation_history_read_tools — search validation", () => {
  it("requires a query", () => {
    expect(search({ query: "  ", mode: "phrase", case_sensitive: false }).is_error).toBe(true);
  });

  it("errors on a missing mode, naming the four modes", () => {
    const result = search({ query: "event", case_sensitive: false });
    expect(result.is_error).toBe(true);
    expect(result.text).toBe("`mode` must be one of phrase, any_word, all_words, regex.");
  });

  it("errors on an unknown mode", () => {
    const result = search({ query: "event", mode: "fuzzy", case_sensitive: false });
    expect(result.is_error).toBe(true);
    expect(result.text).toBe("`mode` must be one of phrase, any_word, all_words, regex.");
  });

  it("errors on a non-boolean case_sensitive", () => {
    const result = search({ query: "event", mode: "phrase", case_sensitive: "no" });
    expect(result.is_error).toBe(true);
    expect(result.text).toBe("`case_sensitive` must be true or false.");
  });
});

describe("conversation_history_read_tools — search, phrase mode", () => {
  it("finds the phrase case-insensitively across previous conversations only, newest first, with excerpts", () => {
    const result = search({ query: "EVENT horizon", mode: "phrase", case_sensitive: false });
    expect(result.is_error).toBe(false);
    expect(result.text).toContain('1 conversation contains the phrase "EVENT horizon" (case-insensitive):');
    expect(result.text).toContain("- [2026-03-12] Black holes and what falls in · Physics · conversation_id: black_holes");
    expect(result.text).toContain("What crosses the event horizon.");
    expect(result.text).not.toContain("conversation_id: active");
  });

  it("lists the newest matching conversation first", () => {
    const result = search({ query: "the", mode: "phrase", case_sensitive: false });
    expect(result.text.indexOf("conversation_id: sea")).toBeLessThan(result.text.indexOf("conversation_id: black_holes"));
  });

  it("says when nothing matches", () => {
    const result = search({ query: "volcano", mode: "phrase", case_sensitive: false });
    expect(result.is_error).toBe(false);
    expect(result.text).toContain('No previous conversation contains the phrase "volcano" (case-insensitive).');
  });

  it("caps the listing and says so", () => {
    const many = Array.from({ length: search_result_cap + 5 }, (_, index) =>
      conversation(`c${index}`, `2026-01-${String((index % 28) + 1).padStart(2, "0")}T12:00:00.000Z`, {
        turns: [turn("the same phrase each time", "a reply")],
      }),
    );
    const result = search(
      { query: "same phrase", mode: "phrase", case_sensitive: false },
      { conversations: many, categories: [], active_conversation_id: "none" },
    );
    expect(result.text).toContain(`${search_result_cap + 5} conversations contain`);
    expect(result.text).toContain(`the ${search_result_cap} newest are listed`);
    expect(result.text.match(/conversation_id: /g)?.length).toBe(search_result_cap);
  });

  it("respects case sensitivity", () => {
    const miss = search({ query: "EVENT horizon", mode: "phrase", case_sensitive: true });
    expect(miss.text).toContain("No previous conversation contains");
    const hit = search({ query: "event horizon", mode: "phrase", case_sensitive: true });
    expect(hit.text).toContain("conversation_id: black_holes");
  });

  it("matches as a substring, not a whole word", () => {
    const with_plural = conversation("plural", "2026-04-01T12:00:00.000Z", {
      turns: [turn("Nothing escapes past the horizons we can observe.", "reply")],
    });
    const result = search({ query: "horizon", mode: "phrase", case_sensitive: false }, only_conversation(with_plural));
    expect(result.text).toContain("conversation_id: plural");
  });
});

describe("conversation_history_read_tools — search, any_word mode", () => {
  it("matches a conversation containing at least one of the words", () => {
    const result = search({ query: "volcano sea", mode: "any_word", case_sensitive: false });
    expect(result.text).toContain("at least one of the words");
    expect(result.text).toContain("conversation_id: sea");
    expect(result.text).not.toContain("conversation_id: black_holes");
  });
});

describe("conversation_history_read_tools — search, all_words mode", () => {
  it("requires every word somewhere in the conversation", () => {
    const miss = search({ query: "event sea", mode: "all_words", case_sensitive: false });
    expect(miss.text).toContain("No previous conversation contains all of the words");

    const hit = search({ query: "event light", mode: "all_words", case_sensitive: false });
    expect(hit.text).toContain("conversation_id: black_holes");
  });

  it("qualifies a conversation with one word in one turn's prompt and the other in a different turn's reply", () => {
    const spread_across_turns = conversation("spread", "2026-04-02T12:00:00.000Z", {
      turns: [turn("event of interest", "nothing notable"), turn("a different question", "brought to light")],
    });
    const result = search({ query: "event light", mode: "all_words", case_sensitive: false }, only_conversation(spread_across_turns));
    expect(result.text).toContain("conversation_id: spread");
  });
});

describe("conversation_history_read_tools — search, regex mode", () => {
  it("matches the pattern as a JavaScript regular expression", () => {
    const result = search({ query: "even[t]\\s+hor", mode: "regex", case_sensitive: false });
    expect(result.text).toContain("conversation_id: black_holes");
  });

  it("errors on an invalid pattern with the engine's own message", () => {
    const result = search({ query: "(", mode: "regex", case_sensitive: false });
    expect(result.is_error).toBe(true);
    expect(result.text.startsWith("Invalid regular expression:")).toBe(true);
  });

  it("applies case_sensitive as the regex flag", () => {
    const insensitive = search({ query: "EVENT", mode: "regex", case_sensitive: false });
    expect(insensitive.text).toContain("conversation_id: black_holes");
    const sensitive = search({ query: "EVENT", mode: "regex", case_sensitive: true });
    expect(sensitive.text).toContain("No previous conversation contains");
  });

  it("does not hang and does not produce an empty excerpt for a pattern that can match empty", () => {
    const with_x = conversation("has_x", "2026-04-03T12:00:00.000Z", {
      turns: [turn("a box of examples", "reply")],
    });
    const result = search({ query: "x*", mode: "regex", case_sensitive: false }, only_conversation(with_x));
    expect(result.is_error).toBe(false);
    expect(result.text).toContain("conversation_id: has_x");
    const excerpt_line = result.text.split("\n").find((line) => line.startsWith("  "));
    expect(excerpt_line?.trim()).toBe("a box of examples");
  });
});

describe("conversation_history_read_tools — search excludes the active conversation", () => {
  it("never matches the active conversation, in every mode", () => {
    for (const mode of search_modes) {
      const result = search({ query: "event horizon", mode, case_sensitive: false });
      expect(result.text).not.toContain("conversation_id: active");
    }
  });
});

describe("conversation_history_read_tools — match_conversation", () => {
  const long_around_a_needle = `${"a".repeat(100)} needle ${"b".repeat(100)}`;

  function phrase_matcher(query: string, case_sensitive = false) {
    const matcher = build_search_matcher(query, "phrase", case_sensitive);
    if ("error" in matcher) throw new Error(matcher.error);
    return matcher;
  }

  function all_words_matcher(query: string, case_sensitive = false) {
    const matcher = build_search_matcher(query, "all_words", case_sensitive);
    if ("error" in matcher) throw new Error(matcher.error);
    return matcher;
  }

  it("cuts an excerpt around each match and marks the cuts", () => {
    const with_match = conversation("x", "2026-01-01T12:00:00.000Z", {
      turns: [turn(long_around_a_needle, "nothing here")],
    });
    const excerpts = match_conversation(with_match, phrase_matcher("needle"));
    expect(excerpts).not.toBeNull();
    expect(excerpts).toHaveLength(1);
    expect(excerpts![0].startsWith("…")).toBe(true);
    expect(excerpts![0].endsWith("…")).toBe(true);
    expect(excerpts![0]).toContain("needle");
  });

  it("never repeats an excerpt that two texts of the conversation produce alike", () => {
    const echoed = conversation("x", "2026-01-01T12:00:00.000Z", {
      turns: [turn(long_around_a_needle, long_around_a_needle)],
    });
    expect(match_conversation(echoed, phrase_matcher("needle"))).toHaveLength(1);
  });

  it("returns at most three excerpts per conversation", () => {
    const repeated = conversation("x", "2026-01-01T12:00:00.000Z", {
      turns: [turn("needle needle needle needle", "needle")],
    });
    expect(match_conversation(repeated, phrase_matcher("needle"))?.length).toBeLessThanOrEqual(3);
  });

  it("under all_words, evidences a word occurring once among the three excerpts even when the other word occurs first, five times", () => {
    // Each alpha occurrence carries its own marker and sits over 120 characters from its neighbours, so every excerpt window is distinct and none collapses into another through the excerpt Set's deduplication.
    const alpha_block = (index: number) => `m${index} alpha m${index} ${"-".repeat(130)}`;
    const lopsided_text = [1, 2, 3, 4, 5].map(alpha_block).join(" ") + " beta";
    const lopsided = conversation("x", "2026-01-01T12:00:00.000Z", {
      turns: [turn(lopsided_text, "reply")],
    });
    const excerpts = match_conversation(lopsided, all_words_matcher("alpha beta"));
    expect(excerpts).not.toBeNull();
    expect(excerpts!.length).toBeLessThanOrEqual(3);
    expect(excerpts!.some((excerpt) => excerpt.includes("beta"))).toBe(true);
  });

  it("under all_words, returns null when one word is missing even though the other occurs many times", () => {
    const missing_one = conversation("x", "2026-01-01T12:00:00.000Z", {
      turns: [turn("alpha alpha alpha alpha alpha", "reply")],
    });
    expect(match_conversation(missing_one, all_words_matcher("alpha beta"))).toBeNull();
  });
});
