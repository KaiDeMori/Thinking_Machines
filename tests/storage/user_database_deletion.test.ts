import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach, afterEach } from "vitest";

import { delete_user_database_records } from "@src/storage/user_database_deletion";
import {
  conversations_store_name,
  conversation_categories_store_name,
  tool_results_store_name,
  notebooks_store_name,
  person_information_store_name,
  meetings_store_name,
  custom_styles_store_name,
  open_thinking_machines_database,
} from "@src/storage/indexed_db";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("thinking_machines");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

async function put_raw_record(store_name: string, record: unknown): Promise<void> {
  const database = await open_thinking_machines_database();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(store_name, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.objectStore(store_name).put(record);
    });
  } finally {
    database.close();
  }
}

async function get_all_raw_records(store_name: string): Promise<unknown[]> {
  const database = await open_thinking_machines_database();
  try {
    return await new Promise<unknown[]>((resolve, reject) => {
      const transaction = database.transaction(store_name, "readonly");
      const request = transaction.objectStore(store_name).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

function raw_turn(turn_id: string): Record<string, unknown> {
  return {
    turn_id,
    intent_id: "discuss",
    user_prompt: "hi",
    turn_status: "awaiting_reply",
    created_at: "2026-01-01T00:00:00.000Z",
  };
}

function raw_conversation(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    conversation_id: "conversation-1",
    user_id: "u1",
    intent_id: "discuss",
    created_at: "2026-01-01T00:00:00.000Z",
    conversation_opening: { role: "user", content: "opening" },
    turns: [],
    ...overrides,
  };
}

function raw_category(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { category_id: "cat-1", user_id: "u1", name: "Category", created_at: "2026-01-01T00:00:00.000Z", ...overrides };
}

function raw_tool_result(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { turn_id: "t1", tool_use_id: "tool-1", tool_name: "tool", result: { outcome: "ok", record: {} }, ...overrides };
}

function raw_notebook(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { user_id: "u1", pages: {}, ...overrides };
}

function raw_person_information(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { user_id: "u1", content: "info", ...overrides };
}

function raw_meeting(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    user_id: "u1",
    meeting_kind: "meet_otis",
    wrapped: false,
    created_at: "2026-01-01T00:00:00.000Z",
    turns: [],
    ...overrides,
  };
}

function raw_custom_style(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { style_id: "style-1", user_id: "u1", ...overrides };
}

interface Seeded_database {
  conversations: Record<string, unknown>[];
  categories: Record<string, unknown>[];
  tool_results: Record<string, unknown>[];
  notebooks: Record<string, unknown>[];
  person_information: Record<string, unknown>[];
  meetings: Record<string, unknown>[];
  custom_styles: Record<string, unknown>[];
}

// Two conversations for u1 (two turns each) and one for u2 (one turn), so the deletion's tool-result sweep and the by-user index reads each see more than one record.
async function seed_two_users(parts: { mutate?: (conversations: Record<string, unknown>[]) => void } = {}): Promise<Seeded_database> {
  const conversations = [
    raw_conversation({ conversation_id: "conv-u1-a", user_id: "u1", turns: [raw_turn("turn-u1-a1"), raw_turn("turn-u1-a2")] }),
    raw_conversation({ conversation_id: "conv-u1-b", user_id: "u1", turns: [raw_turn("turn-u1-b1"), raw_turn("turn-u1-b2")] }),
    raw_conversation({ conversation_id: "conv-u2", user_id: "u2", turns: [raw_turn("turn-u2-1")] }),
  ];
  parts.mutate?.(conversations);

  const categories = [
    raw_category({ category_id: "cat-u1-1", user_id: "u1" }),
    raw_category({ category_id: "cat-u1-2", user_id: "u1" }),
    raw_category({ category_id: "cat-u2-1", user_id: "u2" }),
  ];
  const tool_results = [
    raw_tool_result({ turn_id: "turn-u1-a1", tool_use_id: "tool-u1-a1-1" }),
    raw_tool_result({ turn_id: "turn-u1-a1", tool_use_id: "tool-u1-a1-2" }),
    raw_tool_result({ turn_id: "turn-u1-a2", tool_use_id: "tool-u1-a2-1" }),
    raw_tool_result({ turn_id: "turn-u1-a2", tool_use_id: "tool-u1-a2-2" }),
    raw_tool_result({ turn_id: "turn-u1-b1", tool_use_id: "tool-u1-b1-1" }),
    raw_tool_result({ turn_id: "turn-u1-b1", tool_use_id: "tool-u1-b1-2" }),
    raw_tool_result({ turn_id: "turn-u1-b2", tool_use_id: "tool-u1-b2-1" }),
    raw_tool_result({ turn_id: "turn-u1-b2", tool_use_id: "tool-u1-b2-2" }),
    raw_tool_result({ turn_id: "turn-u2-1", tool_use_id: "tool-u2-1-1" }),
  ];
  const notebooks = [raw_notebook({ user_id: "u1" }), raw_notebook({ user_id: "u2" })];
  const person_information = [raw_person_information({ user_id: "u1" }), raw_person_information({ user_id: "u2" })];
  const meetings = [raw_meeting({ user_id: "u1" }), raw_meeting({ user_id: "u2" })];
  const custom_styles = [
    raw_custom_style({ style_id: "style-u1-1", user_id: "u1" }),
    raw_custom_style({ style_id: "style-u1-2", user_id: "u1" }),
    raw_custom_style({ style_id: "style-u2-1", user_id: "u2" }),
  ];

  for (const record of conversations) await put_raw_record(conversations_store_name, record);
  for (const record of categories) await put_raw_record(conversation_categories_store_name, record);
  for (const record of tool_results) await put_raw_record(tool_results_store_name, record);
  for (const record of notebooks) await put_raw_record(notebooks_store_name, record);
  for (const record of person_information) await put_raw_record(person_information_store_name, record);
  for (const record of meetings) await put_raw_record(meetings_store_name, record);
  for (const record of custom_styles) await put_raw_record(custom_styles_store_name, record);

  return { conversations, categories, tool_results, notebooks, person_information, meetings, custom_styles };
}

async function get_all_seven(): Promise<Seeded_database> {
  return {
    conversations: (await get_all_raw_records(conversations_store_name)) as Record<string, unknown>[],
    categories: (await get_all_raw_records(conversation_categories_store_name)) as Record<string, unknown>[],
    tool_results: (await get_all_raw_records(tool_results_store_name)) as Record<string, unknown>[],
    notebooks: (await get_all_raw_records(notebooks_store_name)) as Record<string, unknown>[],
    person_information: (await get_all_raw_records(person_information_store_name)) as Record<string, unknown>[],
    meetings: (await get_all_raw_records(meetings_store_name)) as Record<string, unknown>[],
    custom_styles: (await get_all_raw_records(custom_styles_store_name)) as Record<string, unknown>[],
  };
}

describe("user_database_deletion — delete_user_database_records", () => {
  let received_failures: Storage_failure[];

  beforeEach(async () => {
    await reset_database();
    received_failures = [];
    register_storage_failure_handler((failure) => received_failures.push(failure));
  });

  afterEach(() => {
    clear_storage_failure_handler();
  });

  it("removes exactly the first user's rows from every one of the seven stores", async () => {
    await seed_two_users();

    await delete_user_database_records("u1");

    const after = await get_all_seven();
    expect(after.conversations.map((record) => record.user_id)).toEqual(["u2"]);
    expect(after.categories.map((record) => record.user_id)).toEqual(["u2"]);
    expect(after.tool_results).toHaveLength(1);
    expect(after.tool_results[0].turn_id).toBe("turn-u2-1");
    expect(after.notebooks.map((record) => record.user_id)).toEqual(["u2"]);
    expect(after.person_information.map((record) => record.user_id)).toEqual(["u2"]);
    expect(after.meetings.map((record) => record.user_id)).toEqual(["u2"]);
    expect(after.custom_styles.map((record) => record.user_id)).toEqual(["u2"]);
    for (const store of Object.values(after) as { user_id?: string }[][]) {
      expect(store.some((record) => record.user_id === "u1")).toBe(false);
    }
    expect(received_failures).toHaveLength(0);
  });

  it("an unusable id halts with a Storage_failure and nothing written — the Users page gap closed", async () => {
    const seeded = await seed_two_users();

    await expect(delete_user_database_records("")).rejects.toBeInstanceOf(Storage_failure);

    expect(received_failures).toHaveLength(1);
    expect(await get_all_seven()).toEqual(seeded);
  });

  it("a damaged conversation halts the deletion with nothing written, including the user's first conversation which would otherwise have been deleted", async () => {
    const seeded = await seed_two_users({
      mutate: (conversations) => {
        delete (conversations[1].turns as Record<string, unknown>[])[0].turn_id;
      },
    });

    let caught: unknown;
    try {
      await delete_user_database_records("u1");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "turns[0].turn_id"');
    expect(received_failures).toHaveLength(1);
    expect(await get_all_seven()).toEqual(seeded);
  });

  it("a user with nothing stored resolves without error, and every store is unchanged", async () => {
    const seeded = await seed_two_users();

    await delete_user_database_records("u3");

    expect(received_failures).toHaveLength(0);
    expect(await get_all_seven()).toEqual(seeded);
  });

  it("the meetings prefix delete does not reach a longer id", async () => {
    await put_raw_record(meetings_store_name, raw_meeting({ user_id: "u1" }));
    await put_raw_record(meetings_store_name, raw_meeting({ user_id: "u1x" }));

    await delete_user_database_records("u1");

    const meetings = await get_all_raw_records(meetings_store_name);
    expect(meetings).toHaveLength(1);
    expect((meetings[0] as Record<string, unknown>).user_id).toBe("u1x");
  });

  it("a user whose conversations have no tool-result rows deletes cleanly", async () => {
    await put_raw_record(conversations_store_name, raw_conversation({ conversation_id: "conv-lone", user_id: "u1", turns: [raw_turn("turn-lone")] }));

    await delete_user_database_records("u1");

    expect(await get_all_raw_records(conversations_store_name)).toEqual([]);
    expect(received_failures).toHaveLength(0);
  });
});
