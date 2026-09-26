import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach, afterEach } from "vitest";

import {
  delete_notebook_page,
  read_notebook,
  single_notebook_id,
  validate_stored_notebook,
  write_notebook_page,
  type Stored_notebook,
} from "@src/storage/notebook_store";
import { notebooks_store_name, open_personal_data_database } from "@src/storage/indexed_db";
import { put_record } from "@src/storage/seam/database_seam";
import { Record_validation_error } from "@src/storage/seam/record_validation";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";

describe("notebook_store — validate_stored_notebook", () => {
  it("answers a record deep-equal to its input", () => {
    const input = { notebook_id: "notebook", pages: { A: "1" } };
    expect(validate_stored_notebook(input)).toEqual(input);
  });

  it("throws naming field notebook_id for any value outside 'notebook'", () => {
    expect(() => validate_stored_notebook({ notebook_id: "other", pages: {} })).toThrow(Record_validation_error);
    try {
      validate_stored_notebook({ notebook_id: "other", pages: {} });
    } catch (error) {
      expect((error as Record_validation_error).field_path).toBe("notebook_id");
    }
  });

  it("throws naming field notebook_id for a record carrying no notebook_id at all", () => {
    try {
      validate_stored_notebook({ user_id: "u1", pages: {} });
      throw new Error("expected validate_stored_notebook to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(Record_validation_error);
      expect((error as Record_validation_error).field_path).toBe("notebook_id");
    }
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

async function put_raw_record(record: unknown): Promise<void> {
  const database = await open_personal_data_database();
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

async function get_raw_record(): Promise<unknown> {
  const database = await open_personal_data_database();
  try {
    return await new Promise<unknown>((resolve, reject) => {
      const transaction = database.transaction(notebooks_store_name, "readonly");
      const request = transaction.objectStore(notebooks_store_name).get(single_notebook_id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

async function get_all_raw_records(): Promise<unknown[]> {
  const database = await open_personal_data_database();
  try {
    return await new Promise<unknown[]>((resolve, reject) => {
      const transaction = database.transaction(notebooks_store_name, "readonly");
      const request = transaction.objectStore(notebooks_store_name).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

function raw_notebook(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    notebook_id: "notebook",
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

describe("notebook_store — database", () => {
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
    expect(await read_notebook()).toBeNull();
    expect(received_failures).toHaveLength(0);
  });

  it("the first write creates the record, stored with exactly its two fields", async () => {
    await write_notebook_page("The sea", "text");

    expect(await read_notebook()).toEqual({ notebook_id: "notebook", pages: { "The sea": "text" } });

    const raw = (await get_raw_record()) as Record<string, unknown>;
    expect(Object.keys(raw).sort()).toEqual(["notebook_id", "pages"]);
  });

  it("two concurrent page writes both survive because their get and put share one transaction", async () => {
    await put_raw_record(raw_notebook({ pages: { Sea: "text" } }));

    const first = write_notebook_page("A", "a");
    const second = write_notebook_page("B", "b");
    await first;
    await second;

    const notebook = await read_notebook();
    expect(notebook?.pages).toEqual({ Sea: "text", A: "a", B: "b" });
  });

  it("a write over an existing page replaces its content and leaves the others", async () => {
    await put_raw_record(raw_notebook({ pages: { One: "one", Two: "two" } }));

    await write_notebook_page("One", "one, revised");

    expect((await read_notebook())?.pages).toEqual({ One: "one, revised", Two: "two" });
  });

  it("a write of identical content writes nothing", async () => {
    await put_raw_record(raw_notebook({ pages: { Sea: "text" } }));
    const before = await get_raw_record();

    await write_notebook_page("Sea", "text");

    expect(await get_raw_record()).toEqual(before);
  });

  it("after writing page A then deleting it, the notebooks store holds exactly one record with empty pages", async () => {
    await write_notebook_page("A", "1");

    await delete_notebook_page("A");

    expect(await read_notebook()).toEqual({ notebook_id: "notebook", pages: {} });
    expect(await get_all_raw_records()).toHaveLength(1);
  });

  it("after writing page A then B, the notebooks store holds exactly one record, keyed 'notebook', with both pages", async () => {
    await write_notebook_page("A", "1");
    await write_notebook_page("B", "2");

    const all = await get_all_raw_records();
    expect(all).toHaveLength(1);
    expect((all[0] as Stored_notebook).notebook_id).toBe("notebook");
    expect((all[0] as Stored_notebook).pages).toEqual({ A: "1", B: "2" });
  });

  it("delete_notebook_page removes one page and leaves the others", async () => {
    await put_raw_record(raw_notebook({ pages: { One: "one", Two: "two" } }));

    await delete_notebook_page("One");

    expect(Object.keys((await read_notebook())!.pages)).toEqual(["Two"]);
  });

  it("delete_notebook_page for a title not in the notebook resolves without error, and the record is unchanged", async () => {
    const seed = raw_notebook({ pages: { Sea: "text" } });
    await put_raw_record(seed);

    await delete_notebook_page("Moon");

    expect(received_failures).toHaveLength(0);
    expect(await get_raw_record()).toEqual(seed);
  });

  it("delete_notebook_page with no notebook record leaves a record holding no pages", async () => {
    await delete_notebook_page("Moon");

    expect(await get_raw_record()).toEqual({ notebook_id: "notebook", pages: {} });
  });

  it("the page order survives a mutate", async () => {
    await put_raw_record(raw_notebook({ pages: { One: "1", Two: "2", Three: "3" } }));

    await write_notebook_page("Four", "4");

    expect(Object.keys((await read_notebook())!.pages)).toEqual(["One", "Two", "Three", "Four"]);
  });

  describe("validation", () => {
    it("a stored record whose pages is an array raises a Storage_failure naming field \"pages\"", async () => {
      const seed = raw_notebook({ pages: [] });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_notebook(), "pages");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record()).toEqual(seed);
    });

    it("a stored record whose pages is missing raises a Storage_failure naming field \"pages\"", async () => {
      const seed = raw_notebook();
      delete seed.pages;
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_notebook(), "pages");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record()).toEqual(seed);
    });

    it("a stored page holding a number under the title \"Sea\" raises a Storage_failure naming field \"pages.Sea\"", async () => {
      const seed = raw_notebook({ pages: { Sea: 5 } });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_notebook(), "pages.Sea");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record()).toEqual(seed);
    });

    it("a stored page holding null under a title raises a Storage_failure naming that title's field path", async () => {
      const seed = raw_notebook({ pages: { Moon: null } });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_notebook(), "pages.Moon");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record()).toEqual(seed);
    });

    it("the write refuses a damaged record: writing over a notebook whose pages is an array raises a Storage_failure naming field \"pages\", with nothing written", async () => {
      const seed = raw_notebook({ pages: [] });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(write_notebook_page("A", "a"), "pages");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record()).toEqual(seed);
    });

    it("put_record with a notebook_id other than 'notebook' rejects with a Storage_failure whose location names the put and field notebook_id", async () => {
      let caught: unknown;
      try {
        await put_record({
          store_name: notebooks_store_name,
          record: { notebook_id: "other", pages: {} } as unknown as Stored_notebook,
          validate: validate_stored_notebook,
        });
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(Storage_failure);
      expect((caught as Storage_failure).message).toContain('a record put into store "notebooks", field "notebook_id"');
      expect(await get_all_raw_records()).toEqual([]);
    });
  });
});
