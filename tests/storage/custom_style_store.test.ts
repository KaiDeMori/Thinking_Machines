import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach, afterEach } from "vitest";

import {
  build_custom_style_record,
  mint_style_id,
  read_custom_styles_for_user,
  put_custom_style,
  delete_custom_style_record,
  type Stored_custom_style,
} from "@src/storage/custom_style_store";
import { custom_styles_store_name, open_thinking_machines_database } from "@src/storage/indexed_db";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";

describe("custom_style_store — mint_style_id", () => {
  it("returns a non-empty id", () => {
    expect(mint_style_id().length).toBeGreaterThan(0);
  });

  it("mints a distinct id each call", () => {
    expect(mint_style_id()).not.toBe(mint_style_id());
  });
});

describe("custom_style_store — build_custom_style_record", () => {
  it("assembles the record from its parts", () => {
    const image_blob = new Blob(["x"], { type: "image/avif" });
    const settings = { target_cloud_count: 9 };
    const record = build_custom_style_record({
      style_id: "s1",
      user_id: "u1",
      world_id: "clouds_in_the_sky",
      display_name: "Flowery hill",
      created_at: "2026-01-01T00:00:00.000Z",
      image_blob,
      settings,
    });
    expect(record).toEqual({
      style_id: "s1",
      user_id: "u1",
      world_id: "clouds_in_the_sky",
      display_name: "Flowery hill",
      created_at: "2026-01-01T00:00:00.000Z",
      image_blob,
      settings,
    });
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

function raw_custom_style(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    style_id: "style-1",
    user_id: "u1",
    world_id: "clouds_in_the_sky",
    display_name: "Flowery hill",
    created_at: "2026-01-01T00:00:00.000Z",
    image_blob: new Blob(["x"], { type: "image/avif" }),
    settings: { target_cloud_count: 9 },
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

describe("custom_style_store — database", () => {
  let received_failures: Storage_failure[];

  beforeEach(async () => {
    await reset_database();
    received_failures = [];
    register_storage_failure_handler((failure) => received_failures.push(failure));
  });

  afterEach(() => {
    clear_storage_failure_handler();
  });

  describe("read_custom_styles_for_user", () => {
    it("returns the empty list when nothing is stored, and the halt handler is not called", async () => {
      expect(await read_custom_styles_for_user("u1")).toEqual([]);
      expect(received_failures).toHaveLength(0);
    });

    it("returns one user's styles only", async () => {
      await put_raw_record(custom_styles_store_name, raw_custom_style({ style_id: "style-u1-a" }));
      await put_raw_record(custom_styles_store_name, raw_custom_style({ style_id: "style-u1-b" }));
      await put_raw_record(custom_styles_store_name, raw_custom_style({ style_id: "style-u2", user_id: "u2" }));

      const result = await read_custom_styles_for_user("u1");
      expect(result.map((entry) => entry.style_id).sort()).toEqual(["style-u1-a", "style-u1-b"]);
    });

    it("rejects with a Storage_failure for an empty user_id, calling the halt handler once — the second cross-user path closed", async () => {
      await expect(read_custom_styles_for_user("")).rejects.toBeInstanceOf(Storage_failure);
      expect(received_failures).toHaveLength(1);
    });
  });

  describe("round trip", () => {
    it("put_custom_style then read_custom_styles_for_user returns the same record, with the Blob and the settings intact", async () => {
      const image_blob = new Blob(["x"], { type: "image/avif" });
      const settings = { target_cloud_count: 9 };
      const record = build_custom_style_record({
        style_id: "style-round-trip",
        user_id: "u1",
        world_id: "clouds_in_the_sky",
        display_name: "Flowery hill",
        created_at: "2026-01-01T00:00:00.000Z",
        image_blob,
        settings,
      });

      await put_custom_style(record);
      const result = await read_custom_styles_for_user("u1");

      expect(result).toHaveLength(1);
      expect(result[0].style_id).toBe(record.style_id);
      expect(result[0].user_id).toBe(record.user_id);
      expect(result[0].world_id).toBe(record.world_id);
      expect(result[0].display_name).toBe(record.display_name);
      expect(result[0].created_at).toBe(record.created_at);
      expect(result[0].settings).toEqual(settings);
      expect(result[0].image_blob).toBeInstanceOf(Blob);
    });

    it("a legitimate empty display_name reads back as the empty string, and the halt handler is not called", async () => {
      const seed = raw_custom_style({ display_name: "" });
      await put_raw_record(custom_styles_store_name, seed);

      const result = await read_custom_styles_for_user("u1");

      expect(result[0].display_name).toBe("");
      expect(received_failures).toHaveLength(0);
    });
  });

  describe("validation", () => {
    // Compared against a fresh raw read taken right after the seed is put, not against the in-memory seed object: the seed's image_blob is a real Blob, and structured clone through fake-indexeddb does not hand the same kind of value back, which would make an unrelated field's "unchanged" check fail on the Blob alone.
    it("a stored record whose image_blob is a string raises a Storage_failure naming field \"image_blob\"", async () => {
      const seed = raw_custom_style({ image_blob: "blob" });
      await put_raw_record(custom_styles_store_name, seed);
      const stored_before = await get_raw_record(custom_styles_store_name, "style-1");

      await expect_storage_failure_naming_field(read_custom_styles_for_user("u1"), "image_blob");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(custom_styles_store_name, "style-1")).toEqual(stored_before);
    });

    it("a stored record whose image_blob is missing raises a Storage_failure naming field \"image_blob\"", async () => {
      const seed = raw_custom_style();
      delete seed.image_blob;
      await put_raw_record(custom_styles_store_name, seed);
      const stored_before = await get_raw_record(custom_styles_store_name, "style-1");

      await expect_storage_failure_naming_field(read_custom_styles_for_user("u1"), "image_blob");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(custom_styles_store_name, "style-1")).toEqual(stored_before);
    });

    it("a stored record whose settings is an array raises a Storage_failure naming field \"settings\"", async () => {
      const seed = raw_custom_style({ settings: [] });
      await put_raw_record(custom_styles_store_name, seed);
      const stored_before = await get_raw_record(custom_styles_store_name, "style-1");

      await expect_storage_failure_naming_field(read_custom_styles_for_user("u1"), "settings");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(custom_styles_store_name, "style-1")).toEqual(stored_before);
    });

    it("a stored record whose settings is missing raises a Storage_failure naming field \"settings\"", async () => {
      const seed = raw_custom_style();
      delete seed.settings;
      await put_raw_record(custom_styles_store_name, seed);
      const stored_before = await get_raw_record(custom_styles_store_name, "style-1");

      await expect_storage_failure_naming_field(read_custom_styles_for_user("u1"), "settings");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(custom_styles_store_name, "style-1")).toEqual(stored_before);
    });

    it("a stored record whose style_id is the empty string raises a Storage_failure naming field \"style_id\"", async () => {
      const seed = raw_custom_style({ style_id: "" });
      await put_raw_record(custom_styles_store_name, seed);
      const stored_before = await get_raw_record(custom_styles_store_name, "");

      await expect_storage_failure_naming_field(read_custom_styles_for_user("u1"), "style_id");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(custom_styles_store_name, "")).toEqual(stored_before);
    });

    it("a stored record whose world_id is missing raises a Storage_failure naming field \"world_id\"", async () => {
      const seed = raw_custom_style();
      delete seed.world_id;
      await put_raw_record(custom_styles_store_name, seed);
      const stored_before = await get_raw_record(custom_styles_store_name, "style-1");

      await expect_storage_failure_naming_field(read_custom_styles_for_user("u1"), "world_id");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(custom_styles_store_name, "style-1")).toEqual(stored_before);
    });

    it("a stored record whose created_at is the empty string raises a Storage_failure naming field \"created_at\"", async () => {
      const seed = raw_custom_style({ created_at: "" });
      await put_raw_record(custom_styles_store_name, seed);
      const stored_before = await get_raw_record(custom_styles_store_name, "style-1");

      await expect_storage_failure_naming_field(read_custom_styles_for_user("u1"), "created_at");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(custom_styles_store_name, "style-1")).toEqual(stored_before);
    });

    it("a stored record whose display_name is a number raises a Storage_failure naming field \"display_name\"", async () => {
      const seed = raw_custom_style({ display_name: 5 });
      await put_raw_record(custom_styles_store_name, seed);
      const stored_before = await get_raw_record(custom_styles_store_name, "style-1");

      await expect_storage_failure_naming_field(read_custom_styles_for_user("u1"), "display_name");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(custom_styles_store_name, "style-1")).toEqual(stored_before);
    });

    it("the write validates too: put_custom_style with a string image_blob rejects with a Storage_failure naming field \"image_blob\", writing nothing", async () => {
      const malformed = {
        style_id: "style-bad",
        user_id: "u1",
        world_id: "clouds_in_the_sky",
        display_name: "Flowery hill",
        created_at: "2026-01-01T00:00:00.000Z",
        image_blob: "not a blob",
        settings: {},
      } as unknown as Stored_custom_style;

      await expect_storage_failure_naming_field(put_custom_style(malformed), "image_blob");
      expect(received_failures).toHaveLength(1);
      expect(await get_all_raw_records(custom_styles_store_name)).toEqual([]);
    });
  });

  describe("delete_custom_style_record", () => {
    it("removes exactly the named record, leaving the other one", async () => {
      await put_raw_record(custom_styles_store_name, raw_custom_style({ style_id: "style-1" }));
      await put_raw_record(custom_styles_store_name, raw_custom_style({ style_id: "style-2" }));
      const second_before = await get_raw_record(custom_styles_store_name, "style-2");

      await delete_custom_style_record("style-1");

      expect(await get_all_raw_records(custom_styles_store_name)).toEqual([second_before]);
    });

    it("on a style_id with no record resolves without error, and the store is unchanged", async () => {
      await put_raw_record(custom_styles_store_name, raw_custom_style());
      const before = await get_all_raw_records(custom_styles_store_name);

      await delete_custom_style_record("style-missing");

      expect(received_failures).toHaveLength(0);
      expect(await get_all_raw_records(custom_styles_store_name)).toEqual(before);
    });

    it("rejects with a Storage_failure for an empty style_id, and the store is unchanged", async () => {
      await put_raw_record(custom_styles_store_name, raw_custom_style());
      const before = await get_all_raw_records(custom_styles_store_name);

      await expect(delete_custom_style_record("")).rejects.toBeInstanceOf(Storage_failure);
      expect(received_failures).toHaveLength(1);
      expect(await get_all_raw_records(custom_styles_store_name)).toEqual(before);
    });
  });
});
