import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach } from "vitest";

import type { Message_param } from "@src/anthropic/anthropic_types";
import {
  build_category_record,
  put_category_step,
  read_categories_for_user,
  rename_category_step,
} from "@src/storage/conversation_category_store";
import {
  create_conversation,
  move_conversations_step,
  read_conversation_by_id,
  sort_conversation_step,
  type Stored_turn,
} from "@src/storage/conversation_store";
import { commit_conversation_turn } from "@src/storage/conversation_turn_commit";
import { conversations_store_name, open_thinking_machines_database } from "@src/storage/indexed_db";
import { read_notebook, write_notebook_page_step } from "@src/storage/notebook_store";
import { write_person_information_step, read_person_information } from "@src/storage/person_information_store";
import { read_tool_results_for_turns, type Stored_tool_result } from "@src/storage/tool_result_store";

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("thinking_machines");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

function conversation_opening(): Message_param {
  return { role: "user", content: "opening" };
}

function turn(overrides: Partial<Stored_turn> = {}): Stored_turn {
  return {
    turn_id: "turn-1",
    intent_id: "discuss",
    user_prompt: "hello",
    turn_status: "ready_to_reveal",
    created_at: "2026-01-01T00:00:00.000Z",
    messages: [{ role: "assistant", content: "hi" }],
    message_id: "msg-1",
    ...overrides,
  };
}

function tool_result(overrides: Partial<Stored_tool_result> = {}): Stored_tool_result {
  return {
    turn_id: "turn-1",
    tool_use_id: "tool-1",
    tool_name: "tool",
    result: { outcome: "ok", record: {} },
    ...overrides,
  };
}

describe("conversation_turn_commit — commit_conversation_turn", () => {
  beforeEach(async () => {
    await reset_database();
  });

  it("commits the turn, the staged writes, and the tool_results rows in one transaction", async () => {
    await create_conversation({
      conversation_id: "c1",
      user_id: "u1",
      intent_id: "discuss",
      conversation_opening: conversation_opening(),
    });

    await commit_conversation_turn({
      conversation_id: "c1",
      turn: turn(),
      tool_results: [tool_result()],
      staged_steps: [write_notebook_page_step("u1", "Page", "content"), write_person_information_step("u1", "notes")],
    });

    expect((await read_conversation_by_id("c1"))?.turns).toEqual([turn()]);
    expect((await read_notebook("u1"))?.pages).toEqual({ Page: "content" });
    expect(await read_person_information("u1")).toBe("notes");
    expect((await read_tool_results_for_turns(["turn-1"])).get("turn-1")).toEqual([tool_result()]);
  });

  it("a commit for a conversation absent at commit time aborts, and none of the staged writes land", async () => {
    let caught: unknown;
    try {
      await commit_conversation_turn({
        conversation_id: "conversation-missing",
        turn: turn(),
        tool_results: [tool_result()],
        staged_steps: [write_notebook_page_step("u1", "Page", "content")],
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeDefined();
    expect(await read_notebook("u1")).toBeNull();
    expect((await read_tool_results_for_turns(["turn-1"])).has("turn-1")).toBe(false);
  });

  it("a staged move targeting a conversation deleted during the turn aborts the whole commit", async () => {
    await create_conversation({
      conversation_id: "active",
      user_id: "u1",
      intent_id: "discuss",
      conversation_opening: conversation_opening(),
    });
    await create_conversation({
      conversation_id: "target",
      user_id: "u1",
      intent_id: "discuss",
      conversation_opening: conversation_opening(),
    });
    const category = build_category_record("u1", "Destination");
    await commit_conversation_turn({
      conversation_id: "active",
      turn: turn({ turn_id: "turn-setup" }),
      tool_results: [],
      staged_steps: [put_category_step(category)],
    });

    // The target conversation is deleted between the tool call that staged the move and the commit — the moment the plan's atomicity guarantee has to hold against.
    const database = await open_thinking_machines_database();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(conversations_store_name, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.objectStore(conversations_store_name).delete("target");
    });
    database.close();

    let caught: unknown;
    try {
      await commit_conversation_turn({
        conversation_id: "active",
        turn: turn({ turn_id: "turn-2" }),
        tool_results: [tool_result({ turn_id: "turn-2" })],
        staged_steps: [
          write_notebook_page_step("u1", "Staged before the move", "should not land"),
          move_conversations_step(["target"], category.category_id),
        ],
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeDefined();
    expect((await read_conversation_by_id("active"))?.turns).toEqual([turn({ turn_id: "turn-setup" })]);
    expect(await read_notebook("u1")).toBeNull();
    expect((await read_tool_results_for_turns(["turn-2"])).has("turn-2")).toBe(false);
  });

  it("lands two staged writes to the same notebook record", async () => {
    await create_conversation({
      conversation_id: "c1",
      user_id: "u1",
      intent_id: "discuss",
      conversation_opening: conversation_opening(),
    });

    await commit_conversation_turn({
      conversation_id: "c1",
      turn: turn(),
      tool_results: [],
      staged_steps: [
        write_notebook_page_step("u1", "A", "first"),
        write_notebook_page_step("u1", "B", "second"),
      ],
    });

    expect((await read_notebook("u1"))?.pages).toEqual({ A: "first", B: "second" });
  });

  it("lands a category created and then renamed in the same turn", async () => {
    await create_conversation({
      conversation_id: "c1",
      user_id: "u1",
      intent_id: "discuss",
      conversation_opening: conversation_opening(),
    });
    const category = build_category_record("u1", "Original name");

    await commit_conversation_turn({
      conversation_id: "c1",
      turn: turn(),
      tool_results: [],
      staged_steps: [put_category_step(category), rename_category_step(category.category_id, "Renamed")],
    });

    const categories = await read_categories_for_user("u1");
    expect(categories).toEqual([{ ...category, name: "Renamed" }]);
  });

  it("continues past a re-sort into the current category to land the notebook write staged after it", async () => {
    await create_conversation({
      conversation_id: "c1",
      user_id: "u1",
      intent_id: "discuss",
      conversation_opening: conversation_opening(),
    });
    const category = build_category_record("u1", "Kept category");
    await commit_conversation_turn({
      conversation_id: "c1",
      turn: turn({ turn_id: "turn-setup" }),
      tool_results: [],
      staged_steps: [
        put_category_step(category),
        sort_conversation_step(
          "c1",
          { title: "Title", summary: "Summary", category_id: category.category_id },
          "2026-01-01T00:00:00.000Z",
        ),
      ],
    });

    await commit_conversation_turn({
      conversation_id: "c1",
      turn: turn({ turn_id: "turn-2" }),
      tool_results: [],
      staged_steps: [
        // Re-sorting into the very category the conversation is already in: delete_categories_left_empty has nothing left to check once the kept category is excluded, and must still continue to this write.
        sort_conversation_step(
          "c1",
          { title: "Title, revised", summary: "Summary, revised", category_id: category.category_id },
          "2026-02-01T00:00:00.000Z",
        ),
        write_notebook_page_step("u1", "Notes", "written alongside the re-sort"),
      ],
    });

    const conversation = await read_conversation_by_id("c1");
    expect(conversation?.title).toBe("Title, revised");
    expect(conversation?.category_id).toBe(category.category_id);
    expect((await read_notebook("u1"))?.pages).toEqual({ Notes: "written alongside the re-sort" });
    expect(await read_categories_for_user("u1")).toEqual([category]);
  });
});
