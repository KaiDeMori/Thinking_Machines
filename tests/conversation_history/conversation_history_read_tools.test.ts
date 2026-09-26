import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach } from "vitest";

import type { Tool_use_block } from "@src/anthropic/anthropic_types";
import {
  build_search_matcher,
  conversation_history_overview_tool_name,
  conversation_history_read_tool_bundle,
  conversation_history_read_tools,
  evaluate_conversation_history_read_tool,
  excerpt_radius,
  excerpts_per_conversation,
  match_conversation,
  read_tool_reply_head_length,
  search_modes,
  search_result_cap,
} from "@src/conversation_history/conversation_history_read_tools";
import type { Conversation_history_snapshot } from "@src/conversation_history/conversation_history_snapshot";
import { max_first_prompt_line_length } from "@src/conversation_history/shelf";
import { create_turn_write_set } from "@src/otis/turn_write_set";
import type { Stored_conversation_category } from "@src/storage/conversation_category_store";
import { create_conversation } from "@src/storage/conversation_store";
import type { Stored_conversation, Stored_turn } from "@src/storage/conversation_store";

function call(name: string, input: Record<string, unknown> = {}): Tool_use_block {
  return { type: "tool_use", id: "t", name, input } as unknown as Tool_use_block;
}

function overview(uncapped: unknown, given_snapshot: Conversation_history_snapshot = snapshot) {
  return evaluate_conversation_history_read_tool(given_snapshot, call("conversation_history_overview", { uncapped }));
}

function read(conversation_id: string, uncapped: unknown, given_snapshot: Conversation_history_snapshot = snapshot) {
  return evaluate_conversation_history_read_tool(
    given_snapshot,
    call("conversation_history_read", { conversation_id, uncapped }),
  );
}

function search(input: Record<string, unknown>, given_snapshot: Conversation_history_snapshot = snapshot) {
  return evaluate_conversation_history_read_tool(
    given_snapshot,
    call("conversation_history_search", { uncapped: false, ...input }),
  );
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
    intent_id: "discuss",
    created_at,
    conversation_opening: { role: "user", content: "opening" },
    turns: [],
    ...extra,
  };
}

const physics: Stored_conversation_category = {
  category_id: "physics",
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

function only_conversations(...conversations_to_search: Stored_conversation[]): Conversation_history_snapshot {
  return { conversations: conversations_to_search, categories: [], active_conversation_id: "none" };
}

const long_first_line = "a".repeat(400);
const long_reply = "r".repeat(read_tool_reply_head_length + 200);

const uncapped_frame = "Uncapped: everything below is whole.";
const capped_nothing_cut_frame = "Capped, but nothing was cut: everything below is whole.";
const uncapped_search_frame =
  "Uncapped: every matching conversation, every match, and each excerpt is the whole text that contains it.";
const excerpt_caps_part = `each conversation shows up to ${excerpts_per_conversation} excerpts, each up to ${excerpt_radius} characters on each side of a match`;
const capped_search_frame = `Capped: ${excerpt_caps_part}. The stored conversations are complete. Search again with uncapped: true to see every match in its whole text.`;
const one_title_part = `1 title shows only the first ${max_first_prompt_line_length} characters of its first prompt line`;

function first_line_of(text: string): string {
  return text.split("\n")[0];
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

  it("requires uncapped as a boolean on every tool, beside each tool's own parameters", () => {
    const [overview_tool, read_tool, search_tool] = conversation_history_read_tools;
    expect(overview_tool.input_schema.required).toEqual(["uncapped"]);
    expect(read_tool.input_schema.required).toEqual(["conversation_id", "uncapped"]);
    expect(search_tool.input_schema.required).toEqual(["query", "mode", "case_sensitive", "uncapped"]);
    for (const tool of conversation_history_read_tools) {
      const properties = tool.input_schema.properties as { uncapped: { type: string } };
      expect(properties.uncapped.type).toBe("boolean");
    }
  });

  it("restricts the search mode to the four search modes", () => {
    const properties = conversation_history_read_tools[2].input_schema.properties as { mode: { enum: readonly string[] } };
    expect(properties.mode.enum).toEqual(search_modes);
  });

  it("states every default cap in the descriptions", () => {
    const [overview_tool, read_tool, search_tool] = conversation_history_read_tools;
    expect(overview_tool.description).toContain(`capped at ${max_first_prompt_line_length} characters`);
    expect(read_tool.description).toContain(`capped at its first ${read_tool_reply_head_length} characters`);
    expect(read_tool.description).toContain(`first prompt line at ${max_first_prompt_line_length}`);
    expect(search_tool.description).toContain(`the ${search_result_cap} newest matching conversations are listed`);
    expect(search_tool.description).toContain(
      `up to ${excerpts_per_conversation} excerpts of up to ${excerpt_radius} characters on each side of a match`,
    );
    expect(search_tool.description).toContain(`capped at ${max_first_prompt_line_length} characters`);
  });
});

describe("conversation_history_read_tools — uncapped validation", () => {
  it("errors on a missing or non-boolean uncapped, in every tool", () => {
    const calls = [
      call("conversation_history_overview", {}),
      call("conversation_history_overview", { uncapped: "yes" }),
      call("conversation_history_read", { conversation_id: "sea" }),
      call("conversation_history_read", { conversation_id: "sea", uncapped: 1 }),
      call("conversation_history_search", { query: "sea", mode: "phrase", case_sensitive: false }),
      call("conversation_history_search", { query: "sea", mode: "phrase", case_sensitive: false, uncapped: null }),
    ];
    for (const tool_use of calls) {
      const result = evaluate_conversation_history_read_tool(snapshot, tool_use);
      expect(result.is_error).toBe(true);
      expect(result.text).toBe("`uncapped` must be true or false.");
    }
  });
});

describe("conversation_history_read_tools — overview", () => {
  it("renders the shelf without the active conversation", () => {
    const result = overview(false);
    expect(result.is_error).toBe(false);
    expect(result.text).toContain("## Physics");
    expect(result.text).toContain("conversation_id: black_holes");
    expect(result.text).toContain("conversation_id: sea");
    expect(result.text).not.toContain("conversation_id: active");
  });

  it("opens with the nothing-cut frame when no title reaches its cap", () => {
    expect(first_line_of(overview(false).text)).toBe(capped_nothing_cut_frame);
  });

  it("reports a capped title in the frame and labels it with its lengths", () => {
    const long = conversation("long", "2026-05-01T12:00:00.000Z", { turns: [turn(long_first_line, "reply")] });
    const result = overview(false, only_conversations(long));
    expect(first_line_of(result.text)).toBe(
      `Capped: ${one_title_part}. The stored conversations are complete. Call again with uncapped: true to see everything whole.`,
    );
    expect(result.text).toContain(
      `(first ${max_first_prompt_line_length} of 400 characters) ${"a".repeat(max_first_prompt_line_length)}… (conversation_id: long)`,
    );
  });

  it("shows every title whole when uncapped", () => {
    const long = conversation("long", "2026-05-01T12:00:00.000Z", { turns: [turn(long_first_line, "reply")] });
    const result = overview(true, only_conversations(long));
    expect(first_line_of(result.text)).toBe(uncapped_frame);
    expect(result.text).toContain(`${long_first_line} (conversation_id: long)`);
  });

  it("returns the empty shelf without a frame", () => {
    const result = overview(false, { conversations: [active], categories: [], active_conversation_id: "active" });
    expect(result.text).toBe("No previous conversations.");
  });
});

describe("conversation_history_read_tools — read", () => {
  it("returns the frame, the header, and the numbered transcript of a previous conversation", () => {
    const result = read("black_holes", false);
    expect(result.is_error).toBe(false);
    expect(result.text).toBe(
      [
        capped_nothing_cut_frame,
        "",
        "Date: 2026-03-12",
        "Title: Black holes and what falls in",
        "Category: Physics",
        "Summary: What crosses the event horizon.",
        "",
        "Turn 1",
        "Person: What is an event horizon?",
        "Otis: The boundary past which nothing returns, not even light.",
      ].join("\n"),
    );
  });

  it("names an unsorted conversation's category as unsorted and skips the summary line", () => {
    const result = read("sea", false);
    expect(result.text).toContain("Category: unsorted");
    expect(result.text).not.toContain("Summary:");
  });

  it("errors on a missing id, the active conversation, and an unknown id, without a frame", () => {
    const missing = read(" ", false);
    expect(missing.is_error).toBe(true);
    const active_result = read("active", false);
    expect(active_result.is_error).toBe(true);
    expect(active_result.text).toContain("this very conversation");
    const unknown = read("ghost", false);
    expect(unknown.is_error).toBe(true);
    expect(unknown.text).toContain("'ghost'");
    for (const result of [missing, active_result, unknown]) expect(result.text).not.toMatch(/^(Capped|Uncapped)/);
  });

  it("reports a capped reply in the frame and labels it with its lengths", () => {
    const long_talk = conversation("long_talk", "2026-05-01T12:00:00.000Z", { turns: [turn("Tell me everything", long_reply)] });
    const result = read("long_talk", false, only_conversations(long_talk));
    expect(first_line_of(result.text)).toBe(
      `Capped: the reply of turn 1 shows only its first ${read_tool_reply_head_length} characters. The stored conversation is complete. Call again with uncapped: true to see everything whole.`,
    );
    expect(result.text).toContain(
      `Otis (first ${read_tool_reply_head_length} of ${long_reply.length} characters): ${"r".repeat(read_tool_reply_head_length)}…`,
    );
  });

  it("names every turn whose reply reaches the cap", () => {
    const talk = conversation("talk", "2026-05-01T12:00:00.000Z", {
      turns: [turn("First", long_reply), turn("Second", "Short."), turn("Third", long_reply)],
    });
    const result = read("talk", false, only_conversations(talk));
    expect(first_line_of(result.text)).toContain(
      `the replies of turns 1 and 3 show only their first ${read_tool_reply_head_length} characters`,
    );
  });

  it("joins a capped title and a capped reply in one frame and labels the title line", () => {
    const talk = conversation("talk", "2026-05-01T12:00:00.000Z", { turns: [turn(long_first_line, long_reply)] });
    const result = read("talk", false, only_conversations(talk));
    expect(first_line_of(result.text)).toBe(
      `Capped: the title shows only the first ${max_first_prompt_line_length} characters of the first prompt line and the reply of turn 1 shows only its first ${read_tool_reply_head_length} characters. The stored conversation is complete. Call again with uncapped: true to see everything whole.`,
    );
    expect(result.text).toContain(
      `Title (first ${max_first_prompt_line_length} of 400 characters): ${"a".repeat(max_first_prompt_line_length)}…`,
    );
    expect(result.text).toContain(`Person: ${long_first_line}`);
  });

  it("returns every reply whole when uncapped", () => {
    const long_talk = conversation("long_talk", "2026-05-01T12:00:00.000Z", { turns: [turn("Tell me everything", long_reply)] });
    const result = read("long_talk", true, only_conversations(long_talk));
    expect(first_line_of(result.text)).toBe(uncapped_frame);
    expect(result.text).toContain(`Otis: ${long_reply}`);
    expect(result.text).not.toContain("(first ");
  });

  it("numbers each turn by its position among the stored turns", () => {
    const talk = conversation("talk", "2026-05-01T12:00:00.000Z", { turns: [turn("   ", "x"), turn("Real", "Reply.")] });
    const result = read("talk", false, only_conversations(talk));
    expect(result.text).toContain("Turn 2\nPerson: Real\nOtis: Reply.");
    expect(result.text).not.toContain("Turn 1");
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
    expect(result.text.startsWith(`${capped_search_frame}\n\n1 conversation contains the phrase "EVENT horizon" (case-insensitive):\n\n`)).toBe(true);
    expect(result.text).toContain("- [2026-03-12] Black holes and what falls in · Physics · conversation_id: black_holes · 2 matches");
    expect(result.text).toContain("  Summary: What crosses the event horizon.");
    expect(result.text).not.toContain("conversation_id: active");
  });

  it("lists the newest matching conversation first", () => {
    const result = search({ query: "the", mode: "phrase", case_sensitive: false });
    expect(result.text.indexOf("conversation_id: sea")).toBeLessThan(result.text.indexOf("conversation_id: black_holes"));
  });

  it("says when nothing matches, without a frame", () => {
    const result = search({ query: "volcano", mode: "phrase", case_sensitive: false });
    expect(result.is_error).toBe(false);
    expect(result.text).toBe('No previous conversation contains the phrase "volcano" (case-insensitive).');
  });

  const many = Array.from({ length: search_result_cap + 5 }, (_, index) =>
    conversation(`c${index}`, `2026-01-${String((index % 28) + 1).padStart(2, "0")}T12:00:00.000Z`, {
      turns: [turn("the same phrase each time", "a reply")],
    }),
  );

  it("caps the listing and says so in the frame", () => {
    const result = search({ query: "same phrase", mode: "phrase", case_sensitive: false }, only_conversations(...many));
    expect(first_line_of(result.text)).toBe(
      `Capped: ${excerpt_caps_part} and only the ${search_result_cap} newest matching conversations are listed. The stored conversations are complete. Search again with uncapped: true to see every match in its whole text.`,
    );
    expect(result.text).toContain(`${search_result_cap + 5} conversations contain`);
    expect(result.text.match(/conversation_id: /g)?.length).toBe(search_result_cap);
  });

  it("lists every matching conversation when uncapped", () => {
    const result = search(
      { query: "same phrase", mode: "phrase", case_sensitive: false, uncapped: true },
      only_conversations(...many),
    );
    expect(first_line_of(result.text)).toBe(uncapped_search_frame);
    expect(result.text.match(/conversation_id: /g)?.length).toBe(search_result_cap + 5);
  });

  it("reports a capped title of a listed hit in the frame and labels it in the hit head", () => {
    const long_title = conversation("long_title", "2026-05-01T12:00:00.000Z", {
      turns: [turn(`needle ${long_first_line}`, "reply")],
    });
    const result = search({ query: "needle", mode: "phrase", case_sensitive: false }, only_conversations(long_title));
    expect(first_line_of(result.text)).toBe(
      `Capped: ${excerpt_caps_part} and ${one_title_part}. The stored conversations are complete. Search again with uncapped: true to see every match in its whole text.`,
    );
    expect(result.text).toContain(`] (first ${max_first_prompt_line_length} of ${long_first_line.length + 7} characters) needle `);
  });

  it("names the source of every excerpt", () => {
    const sorted = conversation("sorted", "2026-05-01T12:00:00.000Z", { title: "Tides", summary: "Tides again" });
    const talk = conversation("talk", "2026-05-02T12:00:00.000Z", {
      turns: [turn("hello", "hi there"), turn("tides?", "tides!")],
    });
    const result = search({ query: "tides", mode: "phrase", case_sensitive: false }, only_conversations(sorted, talk));
    expect(result.text).toContain("\n  Title: Tides\n");
    expect(result.text).toContain("\n  Summary: Tides again");
    expect(result.text).toContain("\n  Turn 2, Person: tides?\n");
    expect(result.text).toContain("\n  Turn 2, Otis: tides!");
  });

  it("counts the matches of a hit, and the excerpts shown when the excerpt cap cuts", () => {
    const single = conversation("single", "2026-05-01T12:00:00.000Z", { turns: [turn("a volcano", "reply")] });
    const single_result = search({ query: "volcano", mode: "phrase", case_sensitive: false }, only_conversations(single));
    expect(single_result.text).toContain("conversation_id: single · 1 match\n");

    const spaced = [1, 2, 3, 4, 5].map((index) => `needle${index} ${"-".repeat(130)}`).join(" ");
    const five = conversation("five", "2026-05-01T12:00:00.000Z", { turns: [turn(spaced, "reply")] });
    const five_result = search({ query: "needle", mode: "phrase", case_sensitive: false }, only_conversations(five));
    expect(five_result.text).toContain("conversation_id: five · 5 matches, 3 of 5 excerpts shown\n");
  });

  it("shows a whole multi-paragraph reply when uncapped, its continuation lines indented", () => {
    const talk = conversation("talk", "2026-05-01T12:00:00.000Z", {
      turns: [turn("Tell me about the sea", "First paragraph about the sea.\n\nSecond paragraph.")],
    });
    const result = search(
      { query: "second paragraph", mode: "phrase", case_sensitive: false, uncapped: true },
      only_conversations(talk),
    );
    expect(result.text).toContain("  Turn 1, Otis: First paragraph about the sea.\n    \n    Second paragraph.");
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
    const result = search({ query: "horizon", mode: "phrase", case_sensitive: false }, only_conversations(with_plural));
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
    const result = search({ query: "event light", mode: "all_words", case_sensitive: false }, only_conversations(spread_across_turns));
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
    const result = search({ query: "x*", mode: "regex", case_sensitive: false }, only_conversations(with_x));
    expect(result.is_error).toBe(false);
    expect(result.text).toContain("conversation_id: has_x");
    const excerpt_line = result.text.split("\n").find((line) => line.startsWith("  "));
    expect(excerpt_line?.trim()).toBe("Turn 1, Person: a box of examples");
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

  function matcher_for(query: string, mode: "phrase" | "any_word" | "all_words") {
    const matcher = build_search_matcher(query, mode, false);
    if ("error" in matcher) throw new Error(matcher.error);
    return matcher;
  }

  it("cuts an excerpt around each match and marks the cuts", () => {
    const with_match = conversation("x", "2026-01-01T12:00:00.000Z", {
      turns: [turn(long_around_a_needle, "nothing here")],
    });
    const match = match_conversation(with_match, matcher_for("needle", "phrase"), false);
    expect(match).not.toBeNull();
    expect(match!.excerpts).toHaveLength(1);
    const [excerpt] = match!.excerpts;
    expect(excerpt.source).toEqual({ kind: "prompt", turn_number: 1 });
    expect(excerpt.text.startsWith("…")).toBe(true);
    expect(excerpt.text.endsWith("…")).toBe(true);
    expect(excerpt.text).toContain("needle");
  });

  it("keeps an excerpt that two sources produce alike once per source", () => {
    const echoed = conversation("x", "2026-01-01T12:00:00.000Z", {
      turns: [turn(long_around_a_needle, long_around_a_needle)],
    });
    const match = match_conversation(echoed, matcher_for("needle", "phrase"), false);
    expect(match!.excerpts.map((excerpt) => excerpt.source)).toEqual([
      { kind: "prompt", turn_number: 1 },
      { kind: "reply", turn_number: 1 },
    ]);
    expect(match!.excerpts[0].text).toBe(match!.excerpts[1].text);
  });

  it("merges two matches in one short text into one excerpt", () => {
    const short = conversation("x", "2026-01-01T12:00:00.000Z", { turns: [turn("sea and sea", "reply")] });
    const match = match_conversation(short, matcher_for("sea", "phrase"), false);
    expect(match!.match_count).toBe(2);
    expect(match!.excerpts).toHaveLength(1);
    expect(match!.excerpt_count).toBe(1);
  });

  it("returns at most three excerpts and counts every distinct one", () => {
    const spaced = [1, 2, 3, 4, 5].map((index) => `needle${index} ${"-".repeat(130)}`).join(" ");
    const five = conversation("x", "2026-01-01T12:00:00.000Z", { turns: [turn(spaced, "reply")] });
    const match = match_conversation(five, matcher_for("needle", "phrase"), false);
    expect(match!.match_count).toBe(5);
    expect(match!.excerpts).toHaveLength(excerpts_per_conversation);
    expect(match!.excerpt_count).toBe(5);
  });

  it("under all_words, evidences a word occurring once among the three excerpts even when the other word occurs first, five times", () => {
    // Each alpha occurrence carries its own marker and sits over 120 characters from its neighbours, so every excerpt window is distinct and none collapses into another through the deduplication.
    const alpha_block = (index: number) => `m${index} alpha m${index} ${"-".repeat(130)}`;
    const lopsided_text = [1, 2, 3, 4, 5].map(alpha_block).join(" ") + " beta";
    const lopsided = conversation("x", "2026-01-01T12:00:00.000Z", {
      turns: [turn(lopsided_text, "reply")],
    });
    const match = match_conversation(lopsided, matcher_for("alpha beta", "all_words"), false);
    expect(match).not.toBeNull();
    expect(match!.excerpts.length).toBeLessThanOrEqual(3);
    expect(match!.excerpts.some((excerpt) => excerpt.text.includes("beta"))).toBe(true);
  });

  it("under all_words, returns null when one word is missing even though the other occurs many times", () => {
    const missing_one = conversation("x", "2026-01-01T12:00:00.000Z", {
      turns: [turn("alpha alpha alpha alpha alpha", "reply")],
    });
    expect(match_conversation(missing_one, matcher_for("alpha beta", "all_words"), false)).toBeNull();
  });

  it("returns every text that holds a match, whole and in scan order, when uncapped", () => {
    const talk = conversation("x", "2026-01-01T12:00:00.000Z", {
      title: "Needle work",
      turns: [turn("a needle\nin a haystack", "no match here"), turn("x", "needle again")],
    });
    const match = match_conversation(talk, matcher_for("needle", "phrase"), true);
    expect(match!.excerpts).toEqual([
      { source: { kind: "title" }, text: "Needle work" },
      { source: { kind: "prompt", turn_number: 1 }, text: "a needle\nin a haystack" },
      { source: { kind: "reply", turn_number: 2 }, text: "needle again" },
    ]);
    expect(match!.excerpt_count).toBe(3);
  });

  it("counts a span once even when two tokens find it", () => {
    const talk = conversation("x", "2026-01-01T12:00:00.000Z", { turns: [turn("the sea", "reply")] });
    expect(match_conversation(talk, matcher_for("sea sea", "any_word"), false)!.match_count).toBe(1);
  });
});

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

describe("conversation_history_read_tool_bundle — through a turn write set", () => {
  beforeEach(async () => {
    await reset_database();
  });

  it("an overview call sees every stored conversation but the active one", async () => {
    await create_conversation({ conversation_id: "c1", intent_id: "discuss", conversation_opening: { role: "user", content: "opening" } });
    await create_conversation({ conversation_id: "active", intent_id: "discuss", conversation_opening: { role: "user", content: "opening" } });
    const write_set = create_turn_write_set();
    const bundle = conversation_history_read_tool_bundle("active", write_set);

    const result = await bundle.dispatch!(call(conversation_history_overview_tool_name, { uncapped: true }));

    expect(result.text).toContain("conversation_id: c1");
    expect(result.text).not.toContain("conversation_id: active");
  });
});
