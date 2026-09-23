import { describe, it, expect } from "vitest";

import type { Conversation_history_snapshot } from "@src/conversation_history/conversation_history_snapshot";
import {
  apply_staged_history_writes,
  to_storage_step,
  type Staged_history_write,
} from "@src/conversation_history/staged_history_writes";
import type { Stored_conversation_category } from "@src/storage/conversation_category_store";
import type { Stored_conversation } from "@src/storage/conversation_store";

function conversation(conversation_id: string, extra: Partial<Stored_conversation> = {}): Stored_conversation {
  return {
    conversation_id,
    user_id: "u1",
    intent_id: "discuss",
    created_at: "2026-01-01T00:00:00.000Z",
    conversation_opening: { role: "user", content: "opening" },
    turns: [],
    ...extra,
  };
}

function category(category_id: string, name: string): Stored_conversation_category {
  return { category_id, user_id: "u1", name, created_at: "2026-01-01T00:00:00.000Z" };
}

function snapshot(
  conversations: Stored_conversation[],
  categories: Stored_conversation_category[] = [],
): Conversation_history_snapshot {
  return { conversations, categories, active_conversation_id: "active" };
}

describe("apply_staged_history_writes — create_category", () => {
  it("adds the category to the snapshot's list", () => {
    const before = snapshot([], [category("c1", "Physics")]);
    const write: Staged_history_write = { kind: "create_category", category: category("c2", "Cooking") };
    const after = apply_staged_history_writes(before, [write]);
    expect(after.categories.map((entry) => entry.name)).toEqual(["Physics", "Cooking"]);
  });
});

describe("apply_staged_history_writes — sort", () => {
  it("sets the sort fields, including sorted_at, on the matching conversation only", () => {
    const before = snapshot([conversation("sea"), conversation("bread")], [category("c1", "Physics")]);
    const write: Staged_history_write = {
      kind: "sort",
      conversation_id: "sea",
      sort_fields: { title: "The sea", summary: "Salt water.", category_id: "c1" },
      sorted_at: "2026-02-01T00:00:00.000Z",
    };
    const after = apply_staged_history_writes(before, [write]);
    const sea = after.conversations.find((entry) => entry.conversation_id === "sea");
    expect(sea).toMatchObject({ title: "The sea", summary: "Salt water.", category_id: "c1", sorted_at: "2026-02-01T00:00:00.000Z" });
    const bread = after.conversations.find((entry) => entry.conversation_id === "bread");
    expect(bread).toEqual(conversation("bread"));
  });

  it("drops the previous category once nothing references it any more", () => {
    const before = snapshot(
      [conversation("sea", { category_id: "old" })],
      [category("old", "Old"), category("new", "New")],
    );
    const write: Staged_history_write = {
      kind: "sort",
      conversation_id: "sea",
      sort_fields: { title: "t", summary: "s", category_id: "new" },
      sorted_at: "2026-02-01T00:00:00.000Z",
    };
    const after = apply_staged_history_writes(before, [write]);
    expect(after.categories.map((entry) => entry.category_id)).toEqual(["new"]);
  });

  it("keeps the previous category while another conversation still references it", () => {
    const before = snapshot(
      [conversation("sea", { category_id: "old" }), conversation("bread", { category_id: "old" })],
      [category("old", "Old"), category("new", "New")],
    );
    const write: Staged_history_write = {
      kind: "sort",
      conversation_id: "sea",
      sort_fields: { title: "t", summary: "s", category_id: "new" },
      sorted_at: "2026-02-01T00:00:00.000Z",
    };
    const after = apply_staged_history_writes(before, [write]);
    expect(after.categories.map((entry) => entry.category_id).sort()).toEqual(["new", "old"]);
  });

  it("re-sorting a conversation into its current category leaves that category in place", () => {
    const before = snapshot([conversation("sea", { category_id: "cat1" })], [category("cat1", "Cat")]);
    const write: Staged_history_write = {
      kind: "sort",
      conversation_id: "sea",
      sort_fields: { title: "t", summary: "s", category_id: "cat1" },
      sorted_at: "2026-02-01T00:00:00.000Z",
    };
    const after = apply_staged_history_writes(before, [write]);
    expect(after.categories.map((entry) => entry.category_id)).toEqual(["cat1"]);
  });
});

describe("apply_staged_history_writes — move", () => {
  it("sets category_id on every listed conversation, leaving title and summary untouched", () => {
    const before = snapshot(
      [conversation("sea", { title: "The sea" }), conversation("bread"), conversation("moon")],
      [category("dest", "Destination")],
    );
    const write: Staged_history_write = { kind: "move", conversation_ids: ["sea", "bread"], category_id: "dest" };
    const after = apply_staged_history_writes(before, [write]);
    expect(after.conversations.find((entry) => entry.conversation_id === "sea")).toMatchObject({
      title: "The sea",
      category_id: "dest",
    });
    expect(after.conversations.find((entry) => entry.conversation_id === "bread")?.category_id).toBe("dest");
    expect(after.conversations.find((entry) => entry.conversation_id === "moon")?.category_id).toBeUndefined();
  });

  it("drops a category emptied by the move and keeps the destination", () => {
    const before = snapshot(
      [conversation("x", { category_id: "old" })],
      [category("old", "Old"), category("new", "New")],
    );
    const write: Staged_history_write = { kind: "move", conversation_ids: ["x"], category_id: "new" };
    const after = apply_staged_history_writes(before, [write]);
    expect(after.categories.map((entry) => entry.category_id)).toEqual(["new"]);
  });
});

describe("apply_staged_history_writes — rename_category", () => {
  it("renames the matching category, normalising the name, and leaves other categories alone", () => {
    const before = snapshot([], [category("c1", "Cooking"), category("c2", "Physics")]);
    const write: Staged_history_write = { kind: "rename_category", category_id: "c1", new_name: "  Food   and drink " };
    const after = apply_staged_history_writes(before, [write]);
    expect(after.categories).toEqual([category("c1", "Food and drink"), category("c2", "Physics")]);
  });
});

describe("apply_staged_history_writes — several writes applied in sequence", () => {
  it("a category created by a sort is then found by a rename in the same list of writes", () => {
    const before = snapshot([conversation("sea")], []);
    const created_category = category("new-cat", "Nature");
    const writes: Staged_history_write[] = [
      { kind: "create_category", category: created_category },
      {
        kind: "sort",
        conversation_id: "sea",
        sort_fields: { title: "The sea", summary: "", category_id: "new-cat" },
        sorted_at: "2026-02-01T00:00:00.000Z",
      },
      { kind: "rename_category", category_id: "new-cat", new_name: "Natural world" },
    ];
    const after = apply_staged_history_writes(before, writes);
    expect(after.categories).toEqual([category("new-cat", "Natural world")]);
    expect(after.conversations[0].category_id).toBe("new-cat");
  });

  it("a category created and then emptied by a move in the same list of writes disappears", () => {
    const before = snapshot([conversation("x")], [category("other", "Other")]);
    const temp_category = category("temp-cat", "Temp");
    const writes: Staged_history_write[] = [
      { kind: "create_category", category: temp_category },
      {
        kind: "sort",
        conversation_id: "x",
        sort_fields: { title: "x", summary: "", category_id: "temp-cat" },
        sorted_at: "2026-02-01T00:00:00.000Z",
      },
      { kind: "move", conversation_ids: ["x"], category_id: "other" },
    ];
    const after = apply_staged_history_writes(before, writes);
    expect(after.categories.map((entry) => entry.category_id)).toEqual(["other"]);
  });

  it("an empty list of writes leaves the snapshot equal", () => {
    const before = snapshot([conversation("sea")], [category("c1", "Physics")]);
    expect(apply_staged_history_writes(before, [])).toEqual(before);
  });
});

describe("to_storage_step — maps each write kind to the matching store step", () => {
  it("returns a function for every write kind", () => {
    const writes: Staged_history_write[] = [
      { kind: "create_category", category: category("c1", "Physics") },
      {
        kind: "sort",
        conversation_id: "sea",
        sort_fields: { title: "t", summary: "s", category_id: "c1" },
        sorted_at: "2026-01-01T00:00:00.000Z",
      },
      { kind: "move", conversation_ids: ["sea"], category_id: "c1" },
      { kind: "rename_category", category_id: "c1", new_name: "Renamed" },
    ];
    for (const write of writes) expect(typeof to_storage_step(write)).toBe("function");
  });
});
