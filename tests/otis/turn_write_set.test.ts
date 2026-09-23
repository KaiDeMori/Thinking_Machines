import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach } from "vitest";

import type { Message_param } from "@src/anthropic/anthropic_types";
import type { Category_target } from "@src/conversation_history/conversation_history_write_tools";
import {
  previous_conversations_of,
  read_conversation_history_snapshot,
} from "@src/conversation_history/conversation_history_snapshot";
import { create_turn_write_set, type Turn_write_set } from "@src/otis/turn_write_set";
import {
  create_category,
  find_category_by_name,
  read_categories_for_user,
} from "@src/storage/conversation_category_store";
import { create_conversation, sort_conversation, type Stored_turn } from "@src/storage/conversation_store";
import { commit_conversation_turn } from "@src/storage/conversation_turn_commit";
import { read_notebook, write_notebook_page } from "@src/storage/notebook_store";
import { read_person_information } from "@src/storage/person_information_store";

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("thinking_machines");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

function opening(): Message_param {
  return { role: "user", content: "opening" };
}

async function seed_conversation(conversation_id: string, user_id: string): Promise<void> {
  await create_conversation({ conversation_id, user_id, intent_id: "discuss", conversation_opening: opening() });
}

function turn(turn_id: string): Stored_turn {
  return {
    turn_id,
    intent_id: "talked_about",
    user_prompt: "prompt",
    turn_status: "ready_to_reveal",
    created_at: "2026-01-01T00:00:00.000Z",
    messages: [],
    message_id: null,
  };
}

describe("turn_write_set — notebook", () => {
  beforeEach(async () => {
    await reset_database();
  });

  it("a read within the turn sees the turn's own staged write, merged with the stored pages", async () => {
    await write_notebook_page("u1", "Existing", "already here");
    const write_set = create_turn_write_set();

    await write_set.apply_notebook_effect("u1", { kind: "write", page_title: "New", content: "fresh" });

    expect(await write_set.read_notebook_pages("u1")).toEqual({ Existing: "already here", New: "fresh" });
    // Nothing is written until the commit.
    expect((await read_notebook("u1"))?.pages).toEqual({ Existing: "already here" });
  });

  it("a staged delete removes a stored page from the turn's own read", async () => {
    await write_notebook_page("u1", "Existing", "already here");
    const write_set = create_turn_write_set();

    await write_set.apply_notebook_effect("u1", { kind: "delete", page_title: "Existing" });

    expect(await write_set.read_notebook_pages("u1")).toEqual({});
  });

  it("a later staged write overrides an earlier one to the same page within the turn", async () => {
    const write_set = create_turn_write_set();
    await write_set.apply_notebook_effect("u1", { kind: "write", page_title: "Page", content: "first" });
    await write_set.apply_notebook_effect("u1", { kind: "write", page_title: "Page", content: "second" });

    expect(await write_set.read_notebook_pages("u1")).toEqual({ Page: "second" });
  });
});

describe("turn_write_set — person information", () => {
  beforeEach(async () => {
    await reset_database();
  });

  it("staging a write does not touch storage — no tool reads it back within the turn", async () => {
    const write_set = create_turn_write_set();
    await write_set.write_person_information("u1", "a read of the person");
    expect(await read_person_information("u1")).toBeNull();
  });
});

describe("turn_write_set — history staging and the category-target resolution", () => {
  beforeEach(async () => {
    await reset_database();
  });

  it("resolves a 'new' category target once, so a later call in the same turn finds it as 'existing'", async () => {
    await seed_conversation("active", "u1");
    await seed_conversation("sea", "u1");
    const write_set = create_turn_write_set();

    write_set.stage_history_effect("u1", {
      kind: "sort",
      conversation_id: "sea",
      title: "The sea",
      summary: "",
      category: { kind: "new", name: "Nature" },
    });
    const after_first_call = await write_set.read_history_snapshot("u1", "active");
    const created = find_category_by_name(after_first_call.categories, "Nature");
    expect(created).not.toBeNull();

    write_set.stage_history_effect("u1", {
      kind: "rename_category",
      category_id: created!.category_id,
      new_name: "Natural world",
    });

    const overlay = await write_set.read_history_snapshot("u1", "active");
    expect(overlay.categories).toHaveLength(1);
    expect(overlay.categories[0].name).toBe("Natural world");

    await commit_conversation_turn({
      conversation_id: "active",
      turn: turn("t1"),
      tool_results: [],
      staged_steps: write_set.staged_steps(),
    });
    expect(await read_categories_for_user("u1")).toEqual(overlay.categories);
  });
});

type History_snapshot = Awaited<ReturnType<Turn_write_set["read_history_snapshot"]>>;

interface History_scenario {
  name: string;
  setup: () => Promise<void>;
  // Mirrors the real dispatch: reads the category by name off the live snapshot before staging, so an "existing" target carries a real category_id.
  stage: (write_set: Turn_write_set) => Promise<void>;
  check_overlay: (overlay: History_snapshot) => void;
}

const active_conversation_id = "active";
const user_id = "u1";

async function existing_category_target(
  write_set: Turn_write_set,
  name: string,
): Promise<Extract<Category_target, { kind: "existing" }>> {
  const snapshot = await write_set.read_history_snapshot(user_id, active_conversation_id);
  const category = find_category_by_name(snapshot.categories, name);
  if (!category) throw new Error(`No category named '${name}' to resolve.`);
  return { kind: "existing", category_id: category.category_id, name: category.name };
}

const scenarios: History_scenario[] = [
  {
    name: "a created category",
    setup: async () => {
      await seed_conversation(active_conversation_id, user_id);
      await seed_conversation("sea", user_id);
    },
    stage: async (write_set) => {
      write_set.stage_history_effect(user_id, {
        kind: "sort",
        conversation_id: "sea",
        title: "The sea",
        summary: "Salt water.",
        category: { kind: "new", name: "Nature" },
      });
    },
    check_overlay: (overlay) => {
      expect(overlay.categories.map((category) => category.name)).toEqual(["Nature"]);
      const sea = overlay.conversations.find((conversation) => conversation.conversation_id === "sea");
      expect(sea?.category_id).toBe(overlay.categories[0].category_id);
      expect(sea?.title).toBe("The sea");
      expect(typeof sea?.sorted_at).toBe("string");
    },
  },
  {
    name: "a sort",
    setup: async () => {
      await seed_conversation(active_conversation_id, user_id);
      await seed_conversation("black_holes", user_id);
      await create_category(user_id, "Physics");
    },
    stage: async (write_set) => {
      write_set.stage_history_effect(user_id, {
        kind: "sort",
        conversation_id: "black_holes",
        title: "Black holes",
        summary: "What falls in.",
        category: await existing_category_target(write_set, "Physics"),
      });
    },
    check_overlay: (overlay) => {
      const black_holes = overlay.conversations.find((conversation) => conversation.conversation_id === "black_holes");
      expect(black_holes?.category_id).toBe(overlay.categories[0].category_id);
      expect(black_holes?.title).toBe("Black holes");
    },
  },
  {
    name: "a move",
    setup: async () => {
      await seed_conversation(active_conversation_id, user_id);
      await seed_conversation("sea", user_id);
      await seed_conversation("bread", user_id);
      await create_category(user_id, "Physics");
    },
    stage: async (write_set) => {
      write_set.stage_history_effect(user_id, {
        kind: "move",
        conversation_ids: ["sea", "bread"],
        category: await existing_category_target(write_set, "Physics"),
      });
    },
    check_overlay: (overlay) => {
      for (const id of ["sea", "bread"]) {
        expect(overlay.conversations.find((conversation) => conversation.conversation_id === id)?.category_id).toBe(
          overlay.categories[0].category_id,
        );
      }
    },
  },
  {
    name: "a rename",
    setup: async () => {
      await seed_conversation(active_conversation_id, user_id);
      await create_category(user_id, "Cooking");
    },
    stage: async (write_set) => {
      const cooking = await existing_category_target(write_set, "Cooking");
      write_set.stage_history_effect(user_id, {
        kind: "rename_category",
        category_id: cooking.category_id,
        new_name: "Food and drink",
      });
    },
    check_overlay: (overlay) => {
      expect(overlay.categories.map((category) => category.name)).toEqual(["Food and drink"]);
    },
  },
  {
    name: "a category emptied by a move",
    setup: async () => {
      await seed_conversation(active_conversation_id, user_id);
      await seed_conversation("x", user_id);
      const old_category = await create_category(user_id, "Old");
      await create_category(user_id, "New");
      await sort_conversation("x", { title: "x", summary: "", category_id: old_category.category_id });
    },
    stage: async (write_set) => {
      write_set.stage_history_effect(user_id, {
        kind: "move",
        conversation_ids: ["x"],
        category: await existing_category_target(write_set, "New"),
      });
    },
    check_overlay: (overlay) => {
      expect(overlay.categories.map((category) => category.name)).toEqual(["New"]);
    },
  },
  {
    name: "a category created and then emptied in the same turn",
    setup: async () => {
      await seed_conversation(active_conversation_id, user_id);
      await seed_conversation("x", user_id);
      await create_category(user_id, "Other");
    },
    stage: async (write_set) => {
      write_set.stage_history_effect(user_id, {
        kind: "sort",
        conversation_id: "x",
        title: "x",
        summary: "",
        category: { kind: "new", name: "Temp" },
      });
      write_set.stage_history_effect(user_id, {
        kind: "move",
        conversation_ids: ["x"],
        category: await existing_category_target(write_set, "Other"),
      });
    },
    check_overlay: (overlay) => {
      expect(overlay.categories.map((category) => category.name)).toEqual(["Other"]);
    },
  },
];

describe("turn_write_set — the overlay equals the commit", () => {
  beforeEach(async () => {
    await reset_database();
  });

  for (const scenario of scenarios) {
    it(`${scenario.name}: the snapshot read before the commit equals the snapshot read after it`, async () => {
      await scenario.setup();
      const write_set = create_turn_write_set();
      await scenario.stage(write_set);

      const overlay = await write_set.read_history_snapshot(user_id, active_conversation_id);
      scenario.check_overlay(overlay);

      await commit_conversation_turn({
        conversation_id: active_conversation_id,
        turn: turn("t1"),
        tool_results: [],
        staged_steps: write_set.staged_steps(),
      });

      const after = await read_conversation_history_snapshot(user_id, active_conversation_id);
      expect(previous_conversations_of(overlay)).toEqual(previous_conversations_of(after));
      expect(overlay.categories).toEqual(after.categories);
    });
  }
});
