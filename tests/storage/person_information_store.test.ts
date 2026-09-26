import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach, afterEach } from "vitest";

import {
  read_person_information,
  single_person_information_id,
  validate_stored_person_information,
  write_person_information,
} from "@src/storage/person_information_store";
import { open_personal_data_database, person_information_store_name } from "@src/storage/indexed_db";
import { Record_validation_error } from "@src/storage/seam/record_validation";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";

describe("person_information_store — validate_stored_person_information", () => {
  it("answers a record deep-equal to its input", () => {
    const input = { person_information_id: "person_information", content: "x" };
    expect(validate_stored_person_information(input)).toEqual(input);
  });

  it("throws naming field person_information_id for any value outside 'person_information'", () => {
    try {
      validate_stored_person_information({ person_information_id: "other", content: "x" });
      throw new Error("expected validate_stored_person_information to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(Record_validation_error);
      expect((error as Record_validation_error).field_path).toBe("person_information_id");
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
      const transaction = database.transaction(person_information_store_name, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.objectStore(person_information_store_name).put(record);
    });
  } finally {
    database.close();
  }
}

async function get_all_raw_records(): Promise<unknown[]> {
  const database = await open_personal_data_database();
  try {
    return await new Promise<unknown[]>((resolve, reject) => {
      const transaction = database.transaction(person_information_store_name, "readonly");
      const request = transaction.objectStore(person_information_store_name).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

describe("person_information_store — database", () => {
  let received_failures: Storage_failure[];

  beforeEach(async () => {
    await reset_database();
    received_failures = [];
    register_storage_failure_handler((failure) => received_failures.push(failure));
  });

  afterEach(() => {
    clear_storage_failure_handler();
  });

  it("returns null when nothing is stored", async () => {
    expect(await read_person_information()).toBeNull();
  });

  // write_person_information declares content: string, so a non-string content is refused by tsc at the signature and no runtime case exists for it.
  it("reads back the content that was written, including the empty string", async () => {
    await write_person_information("hello");
    expect(await read_person_information()).toBe("hello");

    await write_person_information("");
    expect(await read_person_information()).toBe("");
  });

  it("a second write replaces the content rather than adding a record; the store holds exactly one record under the key 'person_information'", async () => {
    await write_person_information("first");
    await write_person_information("second");

    expect(await read_person_information()).toBe("second");
    const all = await get_all_raw_records();
    expect(all).toHaveLength(1);
    expect((all[0] as { person_information_id: string }).person_information_id).toBe(single_person_information_id);
  });

  it("a stored record whose content field is missing raises a Storage_failure naming the field content, and the read does not return null", async () => {
    await put_raw_record({ person_information_id: "person_information" });
    let caught: unknown;
    try {
      await read_person_information();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "content"');
  });

  it("a stored record whose content is not a string raises a Storage_failure naming the field content", async () => {
    await put_raw_record({ person_information_id: "person_information", content: 42 });
    let caught: unknown;
    try {
      await read_person_information();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "content"');
  });

  it("calls the registered halt handler exactly once for one failing read, with the same Storage_failure the caller receives", async () => {
    await put_raw_record({ person_information_id: "person_information" });

    let caught: unknown;
    try {
      await read_person_information();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect(received_failures).toHaveLength(1);
    expect(received_failures[0]).toBe(caught);
  });

});
