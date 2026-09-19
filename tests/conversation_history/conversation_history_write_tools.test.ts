import { describe, it, expect } from "vitest";

import type { Tool_use_block } from "@src/anthropic/anthropic_types";
import type { Conversation_history_snapshot } from "@src/conversation_history/conversation_history_snapshot";
import {
  conversation_history_write_entry_renderer,
  conversation_history_write_tools,
  evaluate_conversation_history_write_tool,
  render_write_statement,
} from "@src/conversation_history/conversation_history_write_tools";
import type { Stored_conversation_category } from "@src/storage/conversation_category_store";
import type { Stored_conversation } from "@src/storage/conversation_store";

function call(name: string, input: Record<string, unknown> = {}): Tool_use_block {
  return { type: "tool_use", id: "t", name, input } as unknown as Tool_use_block;
}

function conversation(conversation_id: string, extra: Partial<Stored_conversation> = {}): Stored_conversation {
  return {
    conversation_id,
    user_id: "u1",
    intent_id: "discuss",
    first_prompt_line: `first line of ${conversation_id}`,
    created_at: "2026-03-12T12:00:00.000Z",
    conversation_opening: { role: "user", content: "opening" },
    turns: [],
    ...extra,
  };
}

function category(category_id: string, name: string): Stored_conversation_category {
  return { category_id, user_id: "u1", name, created_at: "2026-02-01T12:00:00.000Z" };
}

const physics = category("physics", "Physics");
const cooking = category("cooking", "Cooking");

const snapshot: Conversation_history_snapshot = {
  conversations: [
    conversation("active"),
    conversation("black_holes", { category_id: "physics", title: "Black holes" }),
    conversation("sea"),
    conversation("bread", { category_id: "cooking", title: "Bread" }),
  ],
  categories: [physics, cooking],
  active_conversation_id: "active",
};

describe("conversation_history_write_tools — definitions", () => {
  it("defines the three write tools, all strict", () => {
    expect(conversation_history_write_tools.map((tool) => tool.name)).toEqual([
      "conversation_history_sort",
      "conversation_history_move",
      "conversation_history_rename_category",
    ]);
    for (const tool of conversation_history_write_tools) expect(tool.strict).toBe(true);
  });
});

describe("conversation_history_write_tools — sort", () => {
  it("files a previous conversation into an existing category matched by the rule", () => {
    const evaluation = evaluate_conversation_history_write_tool(
      snapshot,
      call("conversation_history_sort", { conversation_id: "sea", title: "The sea", summary: "Why it pulls.", category_name: " physics " }),
    );
    expect(evaluation.result).toEqual({
      outcome: "ok",
      record: { title: "The sea", category_name: "Physics", category_created: false },
    });
    expect(evaluation.effect).toEqual({
      kind: "sort",
      conversation_id: "sea",
      title: "The sea",
      summary: "Why it pulls.",
      category: { kind: "existing", category_id: "physics", name: "Physics" },
    });
  });

  it("creates a new category for an unmatched name, tidied", () => {
    const evaluation = evaluate_conversation_history_write_tool(
      snapshot,
      call("conversation_history_sort", { conversation_id: "sea", title: "The sea", summary: "", category_name: "  Deep   sea " }),
    );
    expect(evaluation.result).toEqual({
      outcome: "ok",
      record: { title: "The sea", category_name: "Deep sea", category_created: true },
    });
    expect(evaluation.effect).toMatchObject({ kind: "sort", category: { kind: "new", name: "Deep sea" } });
  });

  it("refuses the active conversation, an unknown id, a blank title, and a blank category", () => {
    const active = evaluate_conversation_history_write_tool(
      snapshot,
      call("conversation_history_sort", { conversation_id: "active", title: "x", summary: "", category_name: "Physics" }),
    );
    expect(active.result).toMatchObject({ outcome: "error", status: "conversation_active" });
    expect(active.effect).toEqual({ kind: "none" });

    expect(
      evaluate_conversation_history_write_tool(
        snapshot,
        call("conversation_history_sort", { conversation_id: "ghost", title: "x", summary: "", category_name: "Physics" }),
      ).result,
    ).toMatchObject({ outcome: "error", status: "conversation_unknown" });

    expect(
      evaluate_conversation_history_write_tool(
        snapshot,
        call("conversation_history_sort", { conversation_id: "sea", title: "  ", summary: "", category_name: "Physics" }),
      ).result,
    ).toMatchObject({ outcome: "error", status: "title_missing" });

    expect(
      evaluate_conversation_history_write_tool(
        snapshot,
        call("conversation_history_sort", { conversation_id: "sea", title: "x", summary: "", category_name: " " }),
      ).result,
    ).toMatchObject({ outcome: "error", status: "category_name_missing" });
  });
});

describe("conversation_history_write_tools — move", () => {
  it("moves a list of previous conversations into an existing category, deduplicated", () => {
    const evaluation = evaluate_conversation_history_write_tool(
      snapshot,
      call("conversation_history_move", { conversation_ids: ["bread", "sea", "bread"], category_name: "physics" }),
    );
    expect(evaluation.result).toEqual({
      outcome: "ok",
      record: { conversation_count: 2, category_name: "Physics", category_created: false },
    });
    expect(evaluation.effect).toEqual({
      kind: "move",
      conversation_ids: ["bread", "sea"],
      category: { kind: "existing", category_id: "physics", name: "Physics" },
    });
  });

  it("creates the category when the name is new", () => {
    const evaluation = evaluate_conversation_history_write_tool(
      snapshot,
      call("conversation_history_move", { conversation_ids: ["sea"], category_name: "Ocean" }),
    );
    expect(evaluation.result).toMatchObject({ outcome: "ok", record: { conversation_count: 1, category_created: true } });
  });

  it("refuses an empty list and names every id that is not a previous conversation", () => {
    expect(
      evaluate_conversation_history_write_tool(snapshot, call("conversation_history_move", { conversation_ids: [], category_name: "Physics" })).result,
    ).toMatchObject({ outcome: "error", status: "conversation_ids_missing" });

    const unknown = evaluate_conversation_history_write_tool(
      snapshot,
      call("conversation_history_move", { conversation_ids: ["sea", "active", "ghost"], category_name: "Physics" }),
    );
    expect(unknown.result).toMatchObject({ outcome: "error", status: "conversations_unknown" });
    expect((unknown.result as { detail?: string }).detail).toContain("'active', 'ghost'");
    expect(unknown.effect).toEqual({ kind: "none" });
  });
});

describe("conversation_history_write_tools — rename category", () => {
  it("renames an existing category matched by the rule", () => {
    const evaluation = evaluate_conversation_history_write_tool(
      snapshot,
      call("conversation_history_rename_category", { category_name: "cooking", new_name: " Food  and drink " }),
    );
    expect(evaluation.result).toEqual({ outcome: "ok", record: { previous_name: "Cooking", new_name: "Food and drink" } });
    expect(evaluation.effect).toEqual({ kind: "rename_category", category_id: "cooking", new_name: "Food and drink" });
  });

  it("allows a change of case only", () => {
    const evaluation = evaluate_conversation_history_write_tool(
      snapshot,
      call("conversation_history_rename_category", { category_name: "Cooking", new_name: "COOKING" }),
    );
    expect(evaluation.result.outcome).toBe("ok");
  });

  it("refuses an unknown category, listing the existing ones", () => {
    const evaluation = evaluate_conversation_history_write_tool(
      snapshot,
      call("conversation_history_rename_category", { category_name: "Ghosts", new_name: "Spirits" }),
    );
    expect(evaluation.result).toMatchObject({ outcome: "error", status: "category_unknown" });
    expect((evaluation.result as { detail?: string }).detail).toContain("Physics, Cooking");
  });

  it("refuses a blank new name, an unchanged name, and a name another category holds", () => {
    expect(
      evaluate_conversation_history_write_tool(snapshot, call("conversation_history_rename_category", { category_name: "Cooking", new_name: " " })).result,
    ).toMatchObject({ outcome: "error", status: "new_name_missing" });
    expect(
      evaluate_conversation_history_write_tool(snapshot, call("conversation_history_rename_category", { category_name: "Cooking", new_name: "Cooking" })).result,
    ).toMatchObject({ outcome: "error", status: "name_unchanged" });
    const taken = evaluate_conversation_history_write_tool(
      snapshot,
      call("conversation_history_rename_category", { category_name: "Cooking", new_name: "physics" }),
    );
    expect(taken.result).toMatchObject({ outcome: "error", status: "new_name_taken" });
    expect(taken.effect).toEqual({ kind: "none" });
  });
});

describe("conversation_history_write_tools — the statements", () => {
  it("renders one sentence per write from the stored record", () => {
    expect(render_write_statement("conversation_history_sort", { title: "The sea", category_name: "Physics", category_created: false })).toBe(
      "Sorted “The sea” into Physics.",
    );
    expect(render_write_statement("conversation_history_sort", { title: "The sea", category_name: "Ocean", category_created: true })).toBe(
      "Sorted “The sea” into the new category Ocean.",
    );
    expect(render_write_statement("conversation_history_move", { conversation_count: 1, category_name: "Physics", category_created: false })).toBe(
      "Moved 1 conversation into Physics.",
    );
    expect(render_write_statement("conversation_history_move", { conversation_count: 3, category_name: "Ocean", category_created: true })).toBe(
      "Moved 3 conversations into the new category Ocean.",
    );
    expect(render_write_statement("conversation_history_rename_category", { previous_name: "Cooking", new_name: "Food" })).toBe(
      "Renamed the category Cooking to Food.",
    );
  });

  it("renders nothing for a malformed record or an unknown tool", () => {
    expect(render_write_statement("conversation_history_sort", { title: 3 })).toBeNull();
    expect(render_write_statement("other_tool", {})).toBeNull();
  });

  it("wraps the same sentence in shown_in_chat for Otis and shows it plain to the person", () => {
    const record = { title: "The sea", category_name: "Physics", category_created: false };
    const to_otis = conversation_history_write_entry_renderer.to_otis({
      tool_name: "conversation_history_sort",
      tool_use_id: "t",
      call_input: {},
      result: { outcome: "ok", record },
    });
    expect(to_otis).toBe("<shown_in_chat>\nSorted “The sea” into Physics.\n</shown_in_chat>");
    expect(
      conversation_history_write_entry_renderer.to_user({
        turn_id: "turn",
        tool_use_id: "t",
        tool_name: "conversation_history_sort",
        result: { outcome: "ok", record },
      }),
    ).toBe("Sorted “The sea” into Physics.");
  });

  it("hands an error's detail to Otis and shows the person nothing", () => {
    const result = { outcome: "error" as const, status: "title_missing", detail: "A title is required." };
    expect(
      conversation_history_write_entry_renderer.to_otis({ tool_name: "conversation_history_sort", tool_use_id: "t", call_input: {}, result }),
    ).toBe("A title is required.");
    expect(
      conversation_history_write_entry_renderer.to_user({ turn_id: "turn", tool_use_id: "t", tool_name: "conversation_history_sort", result }),
    ).toBeNull();
  });
});
