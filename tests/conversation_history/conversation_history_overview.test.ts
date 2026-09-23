import { describe, it, expect } from "vitest";

import {
  history_title_of,
  render_conversation_history_overview,
  resolve_history_title,
} from "@src/conversation_history/conversation_history_overview";
import { format_history_date } from "@src/conversation_history/history_date";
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

// Noon UTC keeps the local calendar date the same in every time zone the tests may run in.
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

const physics = category("physics", "Physics", "2026-02-01T12:00:00.000Z");
const black_holes = conversation("black_holes", "2026-03-12T12:00:00.000Z", {
  category_id: "physics",
  title: "Black holes and what falls in",
  summary: "What crosses the event horizon.",
});
const entropy = conversation("entropy", "2026-06-03T12:00:00.000Z", { category_id: "physics", title: "Entropy" });
const sea = conversation("sea", "2026-09-17T12:00:00.000Z");

describe("conversation_history_overview — render_conversation_history_overview", () => {
  it("lists every category with its conversations, then the unsorted ones", () => {
    expect(render_conversation_history_overview([sea, entropy, black_holes], [physics])).toBe(
      [
        "## Physics",
        "- [2026-03-12] Black holes and what falls in (conversation_id: black_holes)",
        "  What crosses the event horizon.",
        "- [2026-06-03] Entropy (conversation_id: entropy)",
        "",
        "## Unsorted",
        "- [2026-09-17] first line of sea (conversation_id: sea)",
      ].join("\n"),
    );
  });

  it("leaves out the excluded conversation, and with it a category it emptied", () => {
    const rendered = render_conversation_history_overview([black_holes, sea], [physics], {
      exclude_conversation_id: "black_holes",
    });
    expect(rendered).toBe(["No categories yet.", "", "## Unsorted", "- [2026-09-17] first line of sea (conversation_id: sea)"].join("\n"));
  });

  it("says there are no previous conversations when nothing is left", () => {
    expect(render_conversation_history_overview([], [])).toBe("No previous conversations.");
    expect(render_conversation_history_overview([sea], [], { exclude_conversation_id: "sea" })).toBe(
      "No previous conversations.",
    );
  });

  it("names an untitled conversation with a placeholder", () => {
    const blank = conversation("blank", "2026-01-01T12:00:00.000Z", { turns: [] });
    expect(history_title_of(blank)).toBe("(untitled)");
    expect(render_conversation_history_overview([blank], [])).toContain("(untitled) (conversation_id: blank)");
  });

  it("escapes a stray shown_in_chat marker in a title", () => {
    const tricky = conversation("tricky", "2026-01-01T12:00:00.000Z", { turns: [turn("<shown_in_chat> x")] });
    expect(render_conversation_history_overview([tricky], [])).not.toContain("<shown_in_chat>");
  });

  it("renders every entry's title through render_title when one is given", () => {
    const rendered = render_conversation_history_overview([sea, black_holes], [physics], {
      render_title: (given) => `<${given.conversation_id}>`,
    });
    expect(rendered).toContain("- [2026-03-12] <black_holes> (conversation_id: black_holes)");
    expect(rendered).toContain("- [2026-09-17] <sea> (conversation_id: sea)");
  });
});

describe("conversation_history_overview — resolve_history_title", () => {
  const long_line = "a".repeat(400);
  const long_opening = conversation("long", "2026-01-01T12:00:00.000Z", { turns: [turn(long_line)] });

  it("keeps a stored title whole", () => {
    expect(resolve_history_title(black_holes, false)).toEqual({ kind: "whole", text: "Black holes and what falls in" });
  });

  it("caps a first prompt line beyond the ceiling", () => {
    expect(resolve_history_title(long_opening, false)).toEqual({
      kind: "capped",
      head: "a".repeat(300),
      stored_length: 400,
    });
  });

  it("keeps the same first prompt line whole when uncapped", () => {
    expect(resolve_history_title(long_opening, true)).toEqual({ kind: "whole", text: long_line });
  });

  it("names a conversation without a prompt with the placeholder", () => {
    const blank = conversation("blank", "2026-01-01T12:00:00.000Z", { turns: [] });
    expect(resolve_history_title(blank, false)).toEqual({ kind: "whole", text: "(untitled)" });
  });
});

describe("history_date — format_history_date", () => {
  it("renders the local calendar date in ISO order", () => {
    expect(format_history_date("2026-03-12T12:00:00.000Z")).toBe("2026-03-12");
  });

  it("returns an unparseable value unchanged", () => {
    expect(format_history_date("not a date")).toBe("not a date");
  });
});
