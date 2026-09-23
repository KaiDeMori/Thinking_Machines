import { describe, it, expect } from "vitest";

import {
  build_shelf_regions,
  first_prompt_line_of,
  full_first_prompt_line_of,
  shelf_title_of,
} from "@src/conversation_history/shelf";
import type { Stored_conversation_category } from "@src/storage/conversation_category_store";
import type { Stored_conversation, Stored_turn } from "@src/storage/conversation_store";

function turn(user_prompt: string): Stored_turn {
  return {
    turn_id: crypto.randomUUID(),
    intent_id: "discuss",
    user_prompt,
    turn_status: "complete",
    created_at: "2026-03-12T12:00:00.000Z",
  };
}

// The prompt of the first turn is where the shelf title of an unsorted conversation comes from, so every fixture carries one.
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
    turns: [turn(`first line of ${conversation_id}`)],
    ...extra,
  };
}

function category(category_id: string, name: string, created_at: string): Stored_conversation_category {
  return { category_id, user_id: "u1", name, created_at };
}

const physics = category("physics", "Physics", "2026-02-01T00:00:00.000Z");
const family = category("family", "Family", "2026-03-01T00:00:00.000Z");
const cooking = category("cooking", "Cooking", "2026-01-15T00:00:00.000Z");

const black_holes = conversation("black_holes", "2026-03-12T21:14:00.000Z", { category_id: "physics", title: "Black holes" });
const entropy = conversation("entropy", "2026-06-03T22:40:00.000Z", { category_id: "physics", title: "Entropy" });
const garden = conversation("garden", "2026-07-21T20:02:00.000Z", { category_id: "family", title: "Grandma's garden" });
const sea = conversation("sea", "2026-09-17T23:05:00.000Z");
const difference = conversation("difference", "2026-09-18T01:12:00.000Z");

describe("shelf — build_shelf_regions", () => {
  it("groups sorted conversations under their categories in category creation order", () => {
    const regions = build_shelf_regions([garden, black_holes, entropy], [family, physics]);
    expect(regions.categories.map((group) => group.category.category_id)).toEqual(["physics", "family"]);
  });

  it("orders the conversations of a category oldest first", () => {
    const regions = build_shelf_regions([entropy, black_holes], [physics]);
    expect(regions.categories[0].conversations.map((c) => c.conversation_id)).toEqual(["black_holes", "entropy"]);
  });

  it("orders the unsorted conversations newest first", () => {
    const regions = build_shelf_regions([sea, difference], []);
    expect(regions.unsorted.map((c) => c.conversation_id)).toEqual(["difference", "sea"]);
  });

  it("leaves out a category with no conversation in it", () => {
    const regions = build_shelf_regions([black_holes], [cooking, physics]);
    expect(regions.categories.map((group) => group.category.category_id)).toEqual(["physics"]);
  });

  it("treats a conversation whose category is unknown as unsorted", () => {
    const orphan = conversation("orphan", "2026-05-01T00:00:00.000Z", { category_id: "gone", title: "Orphan" });
    const regions = build_shelf_regions([orphan, sea], [physics]);
    expect(regions.categories).toEqual([]);
    expect(regions.unsorted.map((c) => c.conversation_id)).toEqual(["sea", "orphan"]);
  });

  it("does not depend on the order the inputs arrive in", () => {
    const shuffled = build_shelf_regions([difference, entropy, garden, sea, black_holes], [family, physics, cooking]);
    const ordered = build_shelf_regions([black_holes, entropy, garden, sea, difference], [cooking, physics, family]);
    expect(shuffled).toEqual(ordered);
  });

  it("returns two empty regions for an empty shelf", () => {
    expect(build_shelf_regions([], [])).toEqual({ categories: [], unsorted: [] });
  });
});

describe("shelf — shelf_title_of", () => {
  it("prefers the title of a sorted conversation", () => {
    expect(shelf_title_of(black_holes)).toBe("Black holes");
  });

  it("falls back to the first prompt line", () => {
    expect(shelf_title_of(sea)).toBe("first line of sea");
  });

  it("treats a blank title as absent", () => {
    expect(shelf_title_of(conversation("blank", "2026-01-01T00:00:00.000Z", { title: "   " }))).toBe("first line of blank");
  });

  it("is empty when neither is set", () => {
    expect(shelf_title_of(conversation("empty", "2026-01-01T00:00:00.000Z", { turns: [] }))).toBe("");
  });
});

describe("shelf — first_prompt_line_of", () => {
  function with_prompt(user_prompt: string): Stored_conversation {
    return conversation("c", "2026-01-01T00:00:00.000Z", { turns: [turn(user_prompt)] });
  }

  it("uses the opening words as written when they are short", () => {
    expect(first_prompt_line_of(with_prompt("Why is the sky blue?"))).toBe("Why is the sky blue?");
  });

  it("takes the first non-empty line and collapses inner whitespace", () => {
    expect(first_prompt_line_of(with_prompt("\n  How   do tides\twork?  \nand the moon"))).toBe("How do tides work?");
  });

  it("keeps a long opening whole up to the ceiling", () => {
    const long_prompt = "a".repeat(200);
    expect(first_prompt_line_of(with_prompt(long_prompt))).toBe(long_prompt);
  });

  it("truncates an opening beyond the ceiling with an ellipsis", () => {
    const line = first_prompt_line_of(with_prompt("a".repeat(400)));
    expect(line.endsWith("…")).toBe(true);
    expect(line.length).toBeLessThanOrEqual(301);
  });

  it("reads the first turn and ignores the ones after it", () => {
    const talk = conversation("talk", "2026-01-01T00:00:00.000Z", {
      turns: [turn("Why do tides happen?"), turn("And what about the moon?")],
    });
    expect(first_prompt_line_of(talk)).toBe("Why do tides happen?");
  });

  it("skips a leading turn whose prompt holds no words", () => {
    const talk = conversation("talk", "2026-01-01T00:00:00.000Z", {
      turns: [turn("   "), turn("Why do tides happen?")],
    });
    expect(first_prompt_line_of(talk)).toBe("Why do tides happen?");
  });

  it("is empty for a conversation that has no turn yet", () => {
    expect(first_prompt_line_of(conversation("fresh", "2026-01-01T00:00:00.000Z", { turns: [] }))).toBe("");
  });
});

describe("shelf — full_first_prompt_line_of", () => {
  it("returns an opening beyond the ceiling uncut", () => {
    const long_prompt = "a".repeat(400);
    const talk = conversation("talk", "2026-01-01T00:00:00.000Z", { turns: [turn(long_prompt)] });
    expect(full_first_prompt_line_of(talk)).toBe(long_prompt);
  });
});
