import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach, afterEach } from "vitest";

import { read_person_information, write_person_information } from "@src/storage/person_information_store";
import { open_thinking_machines_database, person_information_store_name } from "@src/storage/indexed_db";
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
      const transaction = database.transaction(person_information_store_name, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.objectStore(person_information_store_name).put(record);
    });
  } finally {
    database.close();
  }
}

describe("person_information_store", () => {
  let received_failures: Storage_failure[];

  beforeEach(async () => {
    await reset_database();
    received_failures = [];
    register_storage_failure_handler((failure) => received_failures.push(failure));
  });

  afterEach(() => {
    clear_storage_failure_handler();
  });

  it("returns null for a user_id that has no record", async () => {
    expect(await read_person_information("missing-user")).toBeNull();
  });

  // write_person_information declares content: string, so a non-string content is refused by tsc at the signature and no runtime case exists for it.
  it("reads back the content that was written, including the empty string", async () => {
    await write_person_information("user-1", "hello");
    expect(await read_person_information("user-1")).toBe("hello");

    await write_person_information("user-2", "");
    expect(await read_person_information("user-2")).toBe("");
  });

  it("a second write over the same user_id replaces the content rather than adding a record", async () => {
    await write_person_information("user-3", "first");
    await write_person_information("user-3", "second");
    expect(await read_person_information("user-3")).toBe("second");
  });

  it("a stored record whose content field is missing raises a Storage_failure naming the field content, and the read does not return null", async () => {
    await put_raw_record({ user_id: "user-4" });
    let caught: unknown;
    try {
      await read_person_information("user-4");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "content"');
  });

  it("a stored record whose content is not a string raises a Storage_failure naming the field content", async () => {
    await put_raw_record({ user_id: "user-5", content: 42 });
    let caught: unknown;
    try {
      await read_person_information("user-5");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "content"');
  });

  it("calls the registered halt handler exactly once for one failing read, with the same Storage_failure the caller receives", async () => {
    await put_raw_record({ user_id: "user-6" });

    let caught: unknown;
    try {
      await read_person_information("user-6");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect(received_failures).toHaveLength(1);
    expect(received_failures[0]).toBe(caught);
  });

  it("an empty user_id raises a Storage_failure on both read and write, and the write leaves no record behind", async () => {
    let read_error: unknown;
    try {
      await read_person_information("");
    } catch (error) {
      read_error = error;
    }
    expect(read_error).toBeInstanceOf(Storage_failure);

    let write_error: unknown;
    try {
      await write_person_information("", "content");
    } catch (error) {
      write_error = error;
    }
    expect(write_error).toBeInstanceOf(Storage_failure);

    const database = await open_thinking_machines_database();
    const stored_record = await new Promise<unknown>((resolve, reject) => {
      const transaction = database.transaction(person_information_store_name, "readonly");
      const request = transaction.objectStore(person_information_store_name).get("");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    database.close();
    expect(stored_record).toBeUndefined();
  });
});
