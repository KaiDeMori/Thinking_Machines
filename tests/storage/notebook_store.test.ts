import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach, afterEach } from "vitest";

import { read_notebook, write_notebook_page, delete_notebook_page } from "@src/storage/notebook_store";
import { notebooks_store_name, open_thinking_machines_database } from "@src/storage/indexed_db";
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

async function put_raw_record(record: unknown): Promise<void> {
  const database = await open_thinking_machines_database();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(notebooks_store_name, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.objectStore(notebooks_store_name).put(record);
    });
  } finally {
    database.close();
  }
}

async function get_raw_record(user_id: string): Promise<unknown> {
  const database = await open_thinking_machines_database();
  try {
    return await new Promise<unknown>((resolve, reject) => {
      const transaction = database.transaction(notebooks_store_name, "readonly");
      const request = transaction.objectStore(notebooks_store_name).get(user_id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

function raw_notebook(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    user_id: "u1",
    pages: { Sea: "text" },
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
}

describe("notebook_store", () => {
  let received_failures: Storage_failure[];

  beforeEach(async () => {
    await reset_database();
    received_failures = [];
    register_storage_failure_handler((failure) => received_failures.push(failure));
  });

  afterEach(() => {
    clear_storage_failure_handler();
  });

  it("read_notebook is null when nothing is stored, and the halt handler is not called", async () => {
    expect(await read_notebook("u1")).toBeNull();
    expect(received_failures).toHaveLength(0);
  });

  it("the first write creates the record, stored with exactly its two fields", async () => {
    await write_notebook_page("u1", "The sea", "text");

    expect(await read_notebook("u1")).toEqual({ user_id: "u1", pages: { "The sea": "text" } });

    const raw = (await get_raw_record("u1")) as Record<string, unknown>;
    expect(Object.keys(raw).sort()).toEqual(["pages", "user_id"]);
  });

  it("L2: two concurrent page writes both survive because their get and put share one transaction", async () => {
    await put_raw_record(raw_notebook({ pages: { Sea: "text" } }));

    const first = write_notebook_page("u1", "A", "a");
    const second = write_notebook_page("u1", "B", "b");
    await first;
    await second;

    const notebook = await read_notebook("u1");
    expect(notebook?.pages).toEqual({ Sea: "text", A: "a", B: "b" });
  });

  it("a write over an existing page replaces its content and leaves the others", async () => {
    await put_raw_record(raw_notebook({ pages: { One: "one", Two: "two" } }));

    await write_notebook_page("u1", "One", "one, revised");

    expect((await read_notebook("u1"))?.pages).toEqual({ One: "one, revised", Two: "two" });
  });

  it("a write of identical content writes nothing", async () => {
    await put_raw_record(raw_notebook({ pages: { Sea: "text" } }));
    const before = await get_raw_record("u1");

    await write_notebook_page("u1", "Sea", "text");

    expect(await get_raw_record("u1")).toEqual(before);
  });

  it("delete_notebook_page removes one page and leaves the others", async () => {
    await put_raw_record(raw_notebook({ pages: { One: "one", Two: "two" } }));

    await delete_notebook_page("u1", "One");

    expect(Object.keys((await read_notebook("u1"))!.pages)).toEqual(["Two"]);
  });

  it("delete_notebook_page for a title not in the notebook resolves without error, and the record is unchanged", async () => {
    const seed = raw_notebook({ pages: { Sea: "text" } });
    await put_raw_record(seed);

    await delete_notebook_page("u1", "Moon");

    expect(received_failures).toHaveLength(0);
    expect(await get_raw_record("u1")).toEqual(seed);
  });

  it("delete_notebook_page for a user with no notebook record leaves a record holding no pages", async () => {
    await delete_notebook_page("u1", "Moon");

    expect(await get_raw_record("u1")).toEqual({ user_id: "u1", pages: {} });
  });

  it("the page order survives a mutate", async () => {
    await put_raw_record(raw_notebook({ pages: { One: "1", Two: "2", Three: "3" } }));

    await write_notebook_page("u1", "Four", "4");

    expect(Object.keys((await read_notebook("u1"))!.pages)).toEqual(["One", "Two", "Three", "Four"]);
  });

  describe("validation", () => {
    it("a stored record whose pages is an array raises a Storage_failure naming field \"pages\"", async () => {
      const seed = raw_notebook({ pages: [] });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_notebook("u1"), "pages");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record("u1")).toEqual(seed);
    });

    it("a stored record whose pages is missing raises a Storage_failure naming field \"pages\"", async () => {
      const seed = raw_notebook();
      delete seed.pages;
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_notebook("u1"), "pages");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record("u1")).toEqual(seed);
    });

    it("a stored page holding a number under the title \"Sea\" raises a Storage_failure naming field \"pages.Sea\"", async () => {
      const seed = raw_notebook({ pages: { Sea: 5 } });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_notebook("u1"), "pages.Sea");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record("u1")).toEqual(seed);
    });

    it("a stored page holding null under a title raises a Storage_failure naming that title's field path", async () => {
      const seed = raw_notebook({ pages: { Moon: null } });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_notebook("u1"), "pages.Moon");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record("u1")).toEqual(seed);
    });

    it("the write refuses a damaged record: writing over a notebook whose pages is an array raises a Storage_failure naming field \"pages\", with nothing written", async () => {
      const seed = raw_notebook({ pages: [] });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(write_notebook_page("u1", "A", "a"), "pages");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record("u1")).toEqual(seed);
    });
  });

  it("read_notebook('') rejects with a Storage_failure, and the halt handler was called once", async () => {
    await expect(read_notebook("")).rejects.toBeInstanceOf(Storage_failure);
    expect(received_failures).toHaveLength(1);
  });
});
