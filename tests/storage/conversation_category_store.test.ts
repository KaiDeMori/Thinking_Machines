import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach, afterEach } from "vitest";

import {
  build_category_record,
  create_category,
  rename_category,
  read_categories_for_user,
  find_category_by_name,
  normalise_category_name,
  Category_absent_error,
  type Stored_conversation_category,
} from "@src/storage/conversation_category_store";
import { conversation_categories_store_name, open_thinking_machines_database } from "@src/storage/indexed_db";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";

function category(category_id: string, name: string): Stored_conversation_category {
  return { category_id, user_id: "u1", name, created_at: "2026-01-01T00:00:00.000Z" };
}

const categories = [category("c1", "Physics"), category("c2", "Family history"), category("c3", "Äpfel und Birnen")];

describe("conversation_category_store — find_category_by_name", () => {
  it("finds an exact name", () => {
    expect(find_category_by_name(categories, "Physics")?.category_id).toBe("c1");
  });

  it("ignores case", () => {
    expect(find_category_by_name(categories, "physics")?.category_id).toBe("c1");
    expect(find_category_by_name(categories, "FAMILY HISTORY")?.category_id).toBe("c2");
  });

  it("ignores surrounding whitespace and collapses inner whitespace", () => {
    expect(find_category_by_name(categories, "  Family \t history \n")?.category_id).toBe("c2");
  });

  it("applies the same rule to the stored name", () => {
    const untidy = [category("c9", "  Deep   Sea ")];
    expect(find_category_by_name(untidy, "deep sea")?.category_id).toBe("c9");
  });

  it("matches non-ASCII letters case-insensitively", () => {
    expect(find_category_by_name(categories, "ÄPFEL UND BIRNEN")?.category_id).toBe("c3");
    expect(find_category_by_name(categories, "äpfel und birnen")?.category_id).toBe("c3");
  });

  it("returns null for an unknown name", () => {
    expect(find_category_by_name(categories, "Cooking")).toBeNull();
  });

  it("returns null for a blank name", () => {
    expect(find_category_by_name(categories, "")).toBeNull();
    expect(find_category_by_name(categories, "   ")).toBeNull();
  });

  it("returns null when there are no categories", () => {
    expect(find_category_by_name([], "Physics")).toBeNull();
  });
});

describe("conversation_category_store — build_category_record", () => {
  it("normalises the name and stamps an id and a creation time", () => {
    const record = build_category_record("u1", "  Deep   Space ");
    expect(record.user_id).toBe("u1");
    expect(record.name).toBe("Deep Space");
    expect(typeof record.category_id).toBe("string");
    expect(record.category_id).not.toBe("");
    expect(typeof record.created_at).toBe("string");
  });

  it("generates a distinct id on every call", () => {
    const first = build_category_record("u1", "Physics");
    const second = build_category_record("u1", "Physics");
    expect(first.category_id).not.toBe(second.category_id);
  });
});

describe("conversation_category_store — normalise_category_name", () => {
  it("trims and collapses whitespace while keeping the case", () => {
    expect(normalise_category_name("  Family \t  history \n")).toBe("Family history");
  });

  it("leaves a tidy name unchanged", () => {
    expect(normalise_category_name("Physics")).toBe("Physics");
  });
});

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

async function get_raw_record(store_name: string, key: IDBValidKey): Promise<unknown> {
  const database = await open_thinking_machines_database();
  try {
    return await new Promise<unknown>((resolve, reject) => {
      const transaction = database.transaction(store_name, "readonly");
      const request = transaction.objectStore(store_name).get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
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

function raw_category(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    category_id: "cat-1",
    user_id: "u1",
    name: "Physics",
    created_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

async function expect_storage_failure_naming_field(promise: Promise<unknown>, field_path: string): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(Storage_failure);
  expect((caught as Storage_failure).message).toContain(`field "${field_path}"`);
  expect((caught as Storage_failure).message).toContain("conversation_categories");
}

async function expect_category_absent_error(promise: Promise<unknown>, category_id: string): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(Category_absent_error);
  expect(caught).not.toBeInstanceOf(Storage_failure);
  expect((caught as Category_absent_error).message).toContain(`"${category_id}"`);
}

describe("conversation_category_store — database", () => {
  let received_failures: Storage_failure[];

  beforeEach(async () => {
    await reset_database();
    received_failures = [];
    register_storage_failure_handler((failure) => received_failures.push(failure));
  });

  afterEach(() => {
    clear_storage_failure_handler();
  });

  describe("read_categories_for_user", () => {
    it("returns the empty list when nothing is stored, and the halt handler is not called", async () => {
      expect(await read_categories_for_user("u1")).toEqual([]);
      expect(received_failures).toHaveLength(0);
    });

    it("returns one user's categories only, oldest first by creation order", async () => {
      await put_raw_record(
        conversation_categories_store_name,
        raw_category({ category_id: "cat-u1-b", created_at: "2026-02-01T00:00:00.000Z" }),
      );
      await put_raw_record(
        conversation_categories_store_name,
        raw_category({ category_id: "cat-u1-a", created_at: "2026-01-01T00:00:00.000Z" }),
      );
      await put_raw_record(conversation_categories_store_name, raw_category({ category_id: "cat-u2", user_id: "u2" }));

      const result = await read_categories_for_user("u1");
      expect(result.map((entry) => entry.category_id)).toEqual(["cat-u1-a", "cat-u1-b"]);
    });

    it("rejects with a Storage_failure for an empty user_id, calling the halt handler once — the cross-user path closed", async () => {
      await expect(read_categories_for_user("")).rejects.toBeInstanceOf(Storage_failure);
      expect(received_failures).toHaveLength(1);
    });
  });

  describe("validation", () => {
    it("a stored record whose name is missing raises a Storage_failure naming field \"name\"", async () => {
      const seed = raw_category();
      delete seed.name;
      await put_raw_record(conversation_categories_store_name, seed);

      await expect_storage_failure_naming_field(read_categories_for_user("u1"), "name");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(conversation_categories_store_name, "cat-1")).toEqual(seed);
    });

    it("a stored record whose name is the empty string raises a Storage_failure naming field \"name\"", async () => {
      const seed = raw_category({ name: "" });
      await put_raw_record(conversation_categories_store_name, seed);

      await expect_storage_failure_naming_field(read_categories_for_user("u1"), "name");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(conversation_categories_store_name, "cat-1")).toEqual(seed);
    });

    it("a stored record whose name is a number raises a Storage_failure naming field \"name\"", async () => {
      const seed = raw_category({ name: 5 });
      await put_raw_record(conversation_categories_store_name, seed);

      await expect_storage_failure_naming_field(read_categories_for_user("u1"), "name");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(conversation_categories_store_name, "cat-1")).toEqual(seed);
    });

    it("a stored record whose category_id is the empty string raises a Storage_failure naming field \"category_id\"", async () => {
      const seed = raw_category({ category_id: "" });
      await put_raw_record(conversation_categories_store_name, seed);

      await expect_storage_failure_naming_field(read_categories_for_user("u1"), "category_id");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(conversation_categories_store_name, "")).toEqual(seed);
    });

    it("a stored record whose created_at is a number raises a Storage_failure naming field \"created_at\"", async () => {
      const seed = raw_category({ created_at: 5 });
      await put_raw_record(conversation_categories_store_name, seed);

      await expect_storage_failure_naming_field(read_categories_for_user("u1"), "created_at");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(conversation_categories_store_name, "cat-1")).toEqual(seed);
    });
  });

  describe("create_category", () => {
    it("resolves to a normalised record that reads back equal, stored with exactly its four fields", async () => {
      const created = await create_category("u1", "  Deep   Space ");
      expect(created.name).toBe("Deep Space");

      const read_back = await read_categories_for_user("u1");
      expect(read_back).toEqual([created]);

      const raw = (await get_raw_record(conversation_categories_store_name, created.category_id)) as Record<
        string,
        unknown
      >;
      expect(Object.keys(raw).sort()).toEqual(["category_id", "created_at", "name", "user_id"]);
    });

    it("rejects a blank name with a Storage_failure naming field \"name\", writing no category no caller could ever find again", async () => {
      await expect_storage_failure_naming_field(create_category("u1", "   "), "name");
      expect(received_failures).toHaveLength(1);
      expect(await get_all_raw_records(conversation_categories_store_name)).toEqual([]);
    });

    it("rejects an empty user_id with a Storage_failure naming field \"user_id\"", async () => {
      await expect_storage_failure_naming_field(create_category("", "Physics"), "user_id");
      expect(received_failures).toHaveLength(1);
      expect(await get_all_raw_records(conversation_categories_store_name)).toEqual([]);
    });
  });

  describe("rename_category", () => {
    it("renames the stored record in place, leaving the other fields untouched", async () => {
      const seed = raw_category({ name: "Physics" });
      await put_raw_record(conversation_categories_store_name, seed);

      await rename_category("cat-1", "  Natural   Philosophy ");

      const raw = (await get_raw_record(conversation_categories_store_name, "cat-1")) as Record<string, unknown>;
      expect(raw.name).toBe("Natural Philosophy");
      expect(raw.category_id).toBe(seed.category_id);
      expect(raw.user_id).toBe(seed.user_id);
      expect(raw.created_at).toBe(seed.created_at);
    });

    it("rejects with a Category_absent_error for an id with no record, not a Storage_failure, and leaves the store untouched", async () => {
      const before = await get_all_raw_records(conversation_categories_store_name);

      await expect_category_absent_error(rename_category("cat-missing", "Physics"), "cat-missing");

      expect(received_failures).toHaveLength(0);
      expect(await get_all_raw_records(conversation_categories_store_name)).toEqual(before);
    });

    it("writes nothing when the normalised name equals the stored one", async () => {
      const seed = raw_category({ name: "Deep Space" });
      await put_raw_record(conversation_categories_store_name, seed);
      const before = await get_raw_record(conversation_categories_store_name, "cat-1");

      await rename_category("cat-1", " Deep  Space ");

      expect(await get_raw_record(conversation_categories_store_name, "cat-1")).toEqual(before);
    });
  });
});
