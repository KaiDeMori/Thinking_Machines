import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach } from "vitest";

import {
  count_records,
  delete_record,
  mutate_record,
  put_record,
  read_all_records,
  read_record,
  run_storage_transaction,
  run_storage_transaction_steps,
  type Storage_key,
  type Storage_transaction_step,
} from "@src/storage/seam/database_seam";
import {
  expect_object,
  expect_non_empty_string,
  expect_string,
  join_field_path,
  type Record_validator,
} from "@src/storage/seam/record_validation";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";
import {
  conversation_categories_store_name,
  conversations_by_category_index_name,
  conversations_store_name,
  custom_styles_store_name,
  person_information_store_name,
  tool_results_by_turn_index_name,
  tool_results_store_name,
} from "@src/storage/indexed_db";
import { validate_stored_conversation_category, type Stored_conversation_category } from "@src/storage/conversation_category_store";
import { validate_stored_conversation, type Stored_conversation } from "@src/storage/conversation_store";
import type { Message_param } from "@src/anthropic/anthropic_types";

// A generic record shape carrying the person_information store's own key field, so the seam mechanism can be exercised without going through the store's own schema validator.
interface Test_person_information {
  person_information_id: string;
  content: string;
}

const validate_person_information: Record_validator<Test_person_information> = (value, prefix = "") => {
  const record = expect_object(value, prefix || "record");
  return {
    person_information_id: expect_string(record.person_information_id, join_field_path(prefix, "person_information_id")),
    content: expect_string(record.content, join_field_path(prefix, "content")),
  };
};

interface Test_person_information_loose {
  person_information_id: string;
}

const validate_person_information_loose: Record_validator<Test_person_information_loose> = (value, prefix = "") => {
  const record = expect_object(value, prefix || "record");
  return {
    person_information_id: expect_string(record.person_information_id, join_field_path(prefix, "person_information_id")),
  };
};

interface Test_custom_style {
  style_id: string;
}

const validate_test_custom_style: Record_validator<Test_custom_style> = (value, prefix = "") => {
  const record = expect_object(value, prefix || "record");
  return { style_id: expect_string(record.style_id, join_field_path(prefix, "style_id")) };
};

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

async function put_raw_record(store_name: string, record: unknown): Promise<void> {
  const { open_personal_data_database } = await import("@src/storage/indexed_db");
  const database = await open_personal_data_database();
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

async function count_records_in_store(store_name: string): Promise<number> {
  const { open_personal_data_database } = await import("@src/storage/indexed_db");
  const database = await open_personal_data_database();
  try {
    return await new Promise<number>((resolve, reject) => {
      const transaction = database.transaction(store_name, "readonly");
      const request = transaction.objectStore(store_name).count();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

function stored_category(category_id: string, name: string): Stored_conversation_category {
  return { category_id, name, created_at: "2026-01-01T00:00:00.000Z" };
}

function stored_conversation(conversation_id: string): Stored_conversation {
  return {
    conversation_id,
    intent_id: "discuss",
    created_at: "2026-01-01T00:00:00.000Z",
    conversation_opening: { role: "user", content: "opening" } as Message_param,
    turns: [],
  };
}

describe("database_seam — single-request operations", () => {
  beforeEach(async () => {
    await reset_database();
    clear_storage_failure_handler();
  });

  it("read_record returns null for an absent key", async () => {
    expect(
      await read_record({ store_name: person_information_store_name, key: "missing", validate: validate_person_information }),
    ).toBeNull();
  });

  it("raises Storage_failure for an unusable key on read_record, delete_record, and put_record, calling the handler once per failure", async () => {
    const received: Storage_failure[] = [];
    register_storage_failure_handler((failure) => received.push(failure));

    await expect(
      read_record({
        store_name: person_information_store_name,
        key: undefined as unknown as Storage_key,
        validate: validate_person_information,
      }),
    ).rejects.toBeInstanceOf(Storage_failure);

    await expect(
      read_record({ store_name: person_information_store_name, key: "", validate: validate_person_information }),
    ).rejects.toBeInstanceOf(Storage_failure);

    await expect(
      read_record({ store_name: custom_styles_store_name, key: [], validate: validate_test_custom_style }),
    ).rejects.toBeInstanceOf(Storage_failure);

    await expect(delete_record({ store_name: person_information_store_name, key: "" })).rejects.toBeInstanceOf(
      Storage_failure,
    );

    await expect(
      put_record({
        store_name: person_information_store_name,
        record: { person_information_id: "", content: "hello" },
        validate: (value: unknown, prefix = "") => {
          const record = expect_object(value, prefix || "record");
          return {
            person_information_id: expect_non_empty_string(record.person_information_id, join_field_path(prefix, "person_information_id")),
            content: expect_string(record.content, join_field_path(prefix, "content")),
          };
        },
      }),
    ).rejects.toBeInstanceOf(Storage_failure);

    expect(received).toHaveLength(5);
  });

  it("a record that fails its validator raises Storage_failure and the message names the field", async () => {
    await put_raw_record(person_information_store_name, { person_information_id: "corrupted" });
    const received: Storage_failure[] = [];
    register_storage_failure_handler((failure) => received.push(failure));

    await expect(
      read_record({ store_name: person_information_store_name, key: "corrupted", validate: validate_person_information }),
    ).rejects.toBeInstanceOf(Storage_failure);
    expect(received).toHaveLength(1);
    expect(received[0].message).toContain("content");
  });

  it("mutate_record returns absent, created, written, and unchanged, matching the stored state after each", async () => {
    const outcome_absent = await mutate_record({
      store_name: person_information_store_name,
      key: "missing-record",
      validate: validate_person_information,
      change: () => "changed",
    });
    expect(outcome_absent).toBe("absent");
    expect(
      await read_record({ store_name: person_information_store_name, key: "missing-record", validate: validate_person_information }),
    ).toBeNull();

    const outcome_created = await mutate_record({
      store_name: person_information_store_name,
      key: "new-record",
      validate: validate_person_information,
      create: () => ({ person_information_id: "new-record", content: "" }),
      change: (record) => {
        record.content = "seeded";
        return "changed";
      },
    });
    expect(outcome_created).toBe("created");
    expect(
      await read_record({ store_name: person_information_store_name, key: "new-record", validate: validate_person_information }),
    ).toEqual({ person_information_id: "new-record", content: "seeded" });

    const outcome_written = await mutate_record({
      store_name: person_information_store_name,
      key: "new-record",
      validate: validate_person_information,
      change: (record) => {
        record.content = "updated";
        return "changed";
      },
    });
    expect(outcome_written).toBe("written");
    expect(
      await read_record({ store_name: person_information_store_name, key: "new-record", validate: validate_person_information }),
    ).toEqual({ person_information_id: "new-record", content: "updated" });

    const outcome_unchanged = await mutate_record({
      store_name: person_information_store_name,
      key: "new-record",
      validate: validate_person_information,
      change: () => "unchanged",
    });
    expect(outcome_unchanged).toBe("unchanged");
    expect(
      await read_record({ store_name: person_information_store_name, key: "new-record", validate: validate_person_information }),
    ).toEqual({ person_information_id: "new-record", content: "updated" });
  });

  it("a browser-raised request error from a put_record whose record lacks the store's key path rejects with the browser's own error, calls no handler, and nothing lands", async () => {
    const received: Storage_failure[] = [];
    register_storage_failure_handler((failure) => received.push(failure));

    let caught: unknown;
    try {
      await put_record({
        store_name: person_information_store_name,
        record: { content: "no key field here" } as unknown as Test_person_information,
        validate: (value: unknown, prefix = "") => {
          const record = expect_object(value, prefix || "record");
          return { content: expect_string(record.content, join_field_path(prefix, "content")) } as unknown as Test_person_information;
        },
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeDefined();
    expect(caught).not.toBeInstanceOf(Storage_failure);
    expect(received).toHaveLength(0);
    expect(await count_records_in_store(person_information_store_name)).toBe(0);
  });
});

describe("database_seam — read_all_records and count_records", () => {
  beforeEach(async () => {
    await reset_database();
    clear_storage_failure_handler();
  });

  it("read_all_records over conversation_categories answers [] on an empty store", async () => {
    expect(
      await read_all_records({ store_name: conversation_categories_store_name, validate: validate_stored_conversation_category }),
    ).toEqual([]);
  });

  it("read_all_records over conversation_categories answers every record in ascending primary-key order", async () => {
    await put_raw_record(conversation_categories_store_name, stored_category("b", "B"));
    await put_raw_record(conversation_categories_store_name, stored_category("a", "A"));

    const records = await read_all_records({
      store_name: conversation_categories_store_name,
      validate: validate_stored_conversation_category,
    });
    expect(records.map((record) => record.category_id)).toEqual(["a", "b"]);
  });

  it("read_all_records rejects with a Storage_failure naming the field of the one damaged record, and calls the registered handler once", async () => {
    await put_raw_record(conversation_categories_store_name, stored_category("a", ""));
    const received: Storage_failure[] = [];
    register_storage_failure_handler((failure) => received.push(failure));

    let caught: unknown;
    try {
      await read_all_records({ store_name: conversation_categories_store_name, validate: validate_stored_conversation_category });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('a record in store "conversation_categories", field "name"');
    expect(received).toHaveLength(1);
    expect(received[0]).toBe(caught);
  });

  it("count_records over conversations answers 0 on an empty store", async () => {
    expect(await count_records({ store_name: conversations_store_name })).toBe(0);
  });

  it("count_records over conversations counts every stored record", async () => {
    await put_raw_record(conversations_store_name, stored_conversation("a"));
    await put_raw_record(conversations_store_name, stored_conversation("b"));
    await put_raw_record(conversations_store_name, stored_conversation("c"));

    expect(await count_records({ store_name: conversations_store_name })).toBe(3);
  });

  it("a get_all_records issued inside a transaction, after that transaction's own put_record, sees the record it just put", async () => {
    let seen: unknown[] = [];
    await run_storage_transaction({
      store_names: [conversation_categories_store_name],
      operate: (handle) => {
        handle.put_record({
          store_name: conversation_categories_store_name,
          record: stored_category("a", "A"),
          validate: validate_stored_conversation_category,
        });
        handle.get_all_records({
          store_name: conversation_categories_store_name,
          validate: validate_stored_conversation_category,
          receive_records: (records) => {
            seen = records;
          },
        });
      },
    });

    expect(seen.map((record) => (record as { category_id: string }).category_id)).toContain("a");
  });
});

describe("database_seam — index reads through the handle (kept operations)", () => {
  beforeEach(async () => {
    await reset_database();
    clear_storage_failure_handler();
    await put_record({
      store_name: conversations_store_name,
      record: { ...stored_conversation("c1"), category_id: "physics" },
      validate: validate_stored_conversation,
    });
    await put_record({
      store_name: conversations_store_name,
      record: stored_conversation("c2"),
      validate: validate_stored_conversation,
    });
  });

  it("get_records_by_index_key raises instead of returning every record when the index key is unusable", async () => {
    let caught: unknown;
    try {
      await run_storage_transaction({
        store_names: [conversations_store_name],
        operate: (handle) => {
          handle.get_records_by_index_key({
            store_name: conversations_store_name,
            index_name: conversations_by_category_index_name,
            index_key: "",
            validate: validate_stored_conversation,
            receive_records: () => {},
          });
        },
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Storage_failure);
  });

  it("get_records_by_index_key returns only the given key's records when the index key is valid", async () => {
    let seen: unknown[] = [];
    await run_storage_transaction({
      store_names: [conversations_store_name],
      operate: (handle) => {
        handle.get_records_by_index_key({
          store_name: conversations_store_name,
          index_name: conversations_by_category_index_name,
          index_key: "physics",
          validate: validate_stored_conversation,
          receive_records: (records) => {
            seen = records;
          },
        });
      },
    });
    expect((seen as { conversation_id: string }[]).map((record) => record.conversation_id)).toEqual(["c1"]);
  });

  it("count_records_by_index_key counts one key's records only", async () => {
    let count = -1;
    await run_storage_transaction({
      store_names: [conversations_store_name],
      operate: (handle) => {
        handle.count_records_by_index_key({
          store_name: conversations_store_name,
          index_name: conversations_by_category_index_name,
          index_key: "physics",
          receive_count: (received_count) => {
            count = received_count;
          },
        });
      },
    });
    expect(count).toBe(1);
  });

  it("get_primary_keys_by_index_key hands back the keys of one index key, and a following delete_record on each removes exactly those records", async () => {
    await run_storage_transaction({
      store_names: [tool_results_store_name],
      operate: (handle) => {
        handle.put_record({
          store_name: tool_results_store_name,
          record: { turn_id: "t1", tool_use_id: "a", tool_name: "x", result: { outcome: "ok", record: {} } },
          validate: (value) => value as never,
        });
        handle.put_record({
          store_name: tool_results_store_name,
          record: { turn_id: "t1", tool_use_id: "b", tool_name: "x", result: { outcome: "ok", record: {} } },
          validate: (value) => value as never,
        });
        handle.put_record({
          store_name: tool_results_store_name,
          record: { turn_id: "t2", tool_use_id: "c", tool_name: "x", result: { outcome: "ok", record: {} } },
          validate: (value) => value as never,
        });
      },
    });

    await run_storage_transaction({
      store_names: [tool_results_store_name],
      operate: (handle) => {
        handle.get_primary_keys_by_index_key({
          store_name: tool_results_store_name,
          index_name: tool_results_by_turn_index_name,
          index_key: "t1",
          receive_keys: (keys) => {
            for (const key of keys) handle.delete_record({ store_name: tool_results_store_name, key });
          },
        });
      },
    });

    expect(await count_records_in_store(tool_results_store_name)).toBe(1);
  });
});

describe("database_seam — the transaction handle", () => {
  beforeEach(async () => {
    await reset_database();
    clear_storage_failure_handler();
  });

  it("run_storage_transaction whose operate throws synchronously rejects with that error and nothing is written", async () => {
    const thrown_error = new Error("synchronous boom");
    await expect(
      run_storage_transaction({
        store_names: [person_information_store_name],
        operate: (handle) => {
          handle.put_record({
            store_name: person_information_store_name,
            record: { person_information_id: "p1", content: "hello" },
            validate: validate_person_information,
          });
          throw thrown_error;
        },
      }),
    ).rejects.toBe(thrown_error);

    expect(
      await read_record({ store_name: person_information_store_name, key: "p1", validate: validate_person_information }),
    ).toBeNull();
  });

  it("a continuation that throws aborts the transaction, rejects with that same error, and nothing written earlier in that transaction lands", async () => {
    const thrown_error = new Error("continuation boom");
    await expect(
      run_storage_transaction({
        store_names: [person_information_store_name],
        operate: (handle) => {
          handle.put_record({
            store_name: person_information_store_name,
            record: { person_information_id: "p10", content: "hello" },
            validate: validate_person_information,
          });
          handle.get_record({
            store_name: person_information_store_name,
            key: "p10",
            validate: validate_person_information,
            receive_record: () => {
              throw thrown_error;
            },
          });
        },
      }),
    ).rejects.toBe(thrown_error);

    expect(
      await read_record({ store_name: person_information_store_name, key: "p10", validate: validate_person_information }),
    ).toBeNull();
  });

  it("a validator failure inside a continuation rejects with the Storage_failure, not the transaction's abort error, and an earlier put in the same transaction did not land", async () => {
    await put_record({
      store_name: person_information_store_name,
      record: { person_information_id: "p11" },
      validate: validate_person_information_loose,
    });

    const received: Storage_failure[] = [];
    register_storage_failure_handler((failure) => received.push(failure));

    let caught: unknown;
    try {
      await run_storage_transaction({
        store_names: [person_information_store_name],
        operate: (handle) => {
          handle.put_record({
            store_name: person_information_store_name,
            record: { person_information_id: "p12", content: "hello" },
            validate: validate_person_information,
          });
          handle.get_record({
            store_name: person_information_store_name,
            key: "p11",
            validate: validate_person_information,
            receive_record: () => {},
          });
        },
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect(received).toHaveLength(1);
    expect(received[0]).toBe(caught);
    expect(
      await read_record({ store_name: person_information_store_name, key: "p12", validate: validate_person_information }),
    ).toBeNull();
  });

  it("the handle's sequence works: a get_record continuation issues a put_record, whose transaction then commits", async () => {
    await run_storage_transaction({
      store_names: [person_information_store_name],
      operate: (handle) => {
        handle.get_record({
          store_name: person_information_store_name,
          key: "p20",
          validate: validate_person_information,
          receive_record: (record) => {
            expect(record).toBeNull();
            handle.put_record({
              store_name: person_information_store_name,
              record: { person_information_id: "p20", content: "written from a continuation" },
              validate: validate_person_information,
            });
          },
        });
      },
    });

    expect(
      await read_record({ store_name: person_information_store_name, key: "p20", validate: validate_person_information }),
    ).toEqual({ person_information_id: "p20", content: "written from a continuation" });
  });
});

function put_step(record: Test_person_information): Storage_transaction_step {
  return (handle, continue_with) => {
    handle.put_record({ store_name: person_information_store_name, record, validate: validate_person_information });
    continue_with();
  };
}

describe("database_seam — run_storage_transaction_steps", () => {
  beforeEach(async () => {
    await reset_database();
    clear_storage_failure_handler();
  });

  it("an empty step list resolves at once, nothing issued", async () => {
    await expect(
      run_storage_transaction_steps({ store_names: [person_information_store_name], steps: [] }),
    ).resolves.toBeUndefined();
  });

  it("chains several steps through their own continuations, in order", async () => {
    await run_storage_transaction_steps({
      store_names: [person_information_store_name],
      steps: [put_step({ person_information_id: "p1", content: "first" }), put_step({ person_information_id: "p2", content: "second" })],
    });

    expect(
      await read_record({ store_name: person_information_store_name, key: "p1", validate: validate_person_information }),
    ).toEqual({ person_information_id: "p1", content: "first" });
    expect(
      await read_record({ store_name: person_information_store_name, key: "p2", validate: validate_person_information }),
    ).toEqual({ person_information_id: "p2", content: "second" });
  });

  it("a later step's read-modify-write sees an earlier step's put, because requests are issued in step order", async () => {
    await run_storage_transaction_steps({
      store_names: [person_information_store_name],
      steps: [
        put_step({ person_information_id: "p1", content: "seeded" }),
        (handle, continue_with) => {
          handle.get_record({
            store_name: person_information_store_name,
            key: "p1",
            validate: validate_person_information,
            receive_record: (record) => {
              handle.put_record({
                store_name: person_information_store_name,
                record: { person_information_id: "p1", content: `${record?.content ?? ""}, revised` },
                validate: validate_person_information,
              });
              continue_with();
            },
          });
        },
      ],
    });

    expect(
      await read_record({ store_name: person_information_store_name, key: "p1", validate: validate_person_information }),
    ).toEqual({ person_information_id: "p1", content: "seeded, revised" });
  });

  it("rejects naming the index of a step that never continues, and the transaction commits whatever it already issued", async () => {
    const stalling_step: Storage_transaction_step = () => {
      // Never calls continue_with.
    };
    let caught: unknown;
    try {
      await run_storage_transaction_steps({
        store_names: [person_information_store_name],
        steps: [
          put_step({ person_information_id: "p1", content: "issued before the stall" }),
          stalling_step,
          put_step({ person_information_id: "p2", content: "never issued" }),
        ],
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toContain("Step 1");
    expect((caught as Error).message).toContain("never continued");
    expect(
      await read_record({ store_name: person_information_store_name, key: "p1", validate: validate_person_information }),
    ).toEqual({ person_information_id: "p1", content: "issued before the stall" });
    expect(
      await read_record({ store_name: person_information_store_name, key: "p2", validate: validate_person_information }),
    ).toBeNull();
  });

  it("aborts and rejects when a step continues twice, and nothing in that transaction lands", async () => {
    const double_continuing_step: Storage_transaction_step = (handle, continue_with) => {
      handle.put_record({
        store_name: person_information_store_name,
        record: { person_information_id: "p1", content: "put before the double continue" },
        validate: validate_person_information,
      });
      continue_with();
      continue_with();
    };
    let caught: unknown;
    try {
      await run_storage_transaction_steps({
        store_names: [person_information_store_name],
        steps: [double_continuing_step],
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toContain("continued more than once");
    expect(
      await read_record({ store_name: person_information_store_name, key: "p1", validate: validate_person_information }),
    ).toBeNull();
  });
});
