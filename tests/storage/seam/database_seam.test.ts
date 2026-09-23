import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach } from "vitest";

import {
  count_records_by_index_key,
  delete_record,
  mutate_record,
  put_record,
  read_record,
  read_records_by_index_key,
  run_storage_transaction,
  run_storage_transaction_steps,
  type Storage_key,
  type Storage_transaction_step,
} from "@src/storage/seam/database_seam";
import {
  expect_non_empty_string,
  expect_object,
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
  conversations_by_user_index_name,
  conversations_store_name,
  custom_styles_by_user_index_name,
  custom_styles_store_name,
  meetings_store_name,
  open_thinking_machines_database,
  person_information_store_name,
} from "@src/storage/indexed_db";

interface Test_person_information {
  user_id: string;
  content: string;
}

const validate_person_information: Record_validator<Test_person_information> = (value, prefix = "") => {
  const record = expect_object(value, prefix || "record");
  return {
    user_id: expect_string(record.user_id, join_field_path(prefix, "user_id")),
    content: expect_string(record.content, join_field_path(prefix, "content")),
  };
};

interface Test_person_information_loose {
  user_id: string;
}

const validate_person_information_loose: Record_validator<Test_person_information_loose> = (value, prefix = "") => {
  const record = expect_object(value, prefix || "record");
  return { user_id: expect_string(record.user_id, join_field_path(prefix, "user_id")) };
};

interface Test_conversation {
  conversation_id: string;
  user_id: string;
  title: string;
}

const validate_test_conversation: Record_validator<Test_conversation> = (value, prefix = "") => {
  const record = expect_object(value, prefix || "record");
  return {
    conversation_id: expect_string(record.conversation_id, join_field_path(prefix, "conversation_id")),
    user_id: expect_string(record.user_id, join_field_path(prefix, "user_id")),
    title: expect_string(record.title, join_field_path(prefix, "title")),
  };
};

interface Test_meeting {
  user_id: string;
  meeting_kind: string;
  note: string;
}

const validate_test_meeting: Record_validator<Test_meeting> = (value, prefix = "") => {
  const record = expect_object(value, prefix || "record");
  return {
    user_id: expect_string(record.user_id, join_field_path(prefix, "user_id")),
    meeting_kind: expect_string(record.meeting_kind, join_field_path(prefix, "meeting_kind")),
    note: expect_string(record.note, join_field_path(prefix, "note")),
  };
};

interface Test_custom_style {
  style_id: string;
  user_id: string;
}

const validate_test_custom_style: Record_validator<Test_custom_style> = (value, prefix = "") => {
  const record = expect_object(value, prefix || "record");
  return {
    style_id: expect_string(record.style_id, join_field_path(prefix, "style_id")),
    user_id: expect_string(record.user_id, join_field_path(prefix, "user_id")),
  };
};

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

async function count_records_in_store(store_name: string): Promise<number> {
  const database = await open_thinking_machines_database();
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
        record: { user_id: "", content: "hello" },
        validate: (value: unknown, prefix = "") => {
          const record = expect_object(value, prefix || "record");
          return {
            user_id: expect_non_empty_string(record.user_id, join_field_path(prefix, "user_id")),
            content: expect_string(record.content, join_field_path(prefix, "content")),
          };
        },
      }),
    ).rejects.toBeInstanceOf(Storage_failure);

    expect(received).toHaveLength(5);
  });

  it("a record that fails its validator raises Storage_failure and the message names the field", async () => {
    await put_raw_record(person_information_store_name, { user_id: "corrupted" });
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
      key: "missing-user",
      validate: validate_person_information,
      change: () => "changed",
    });
    expect(outcome_absent).toBe("absent");
    expect(
      await read_record({ store_name: person_information_store_name, key: "missing-user", validate: validate_person_information }),
    ).toBeNull();

    const outcome_created = await mutate_record({
      store_name: person_information_store_name,
      key: "new-user",
      validate: validate_person_information,
      create: () => ({ user_id: "new-user", content: "" }),
      change: (record) => {
        record.content = "seeded";
        return "changed";
      },
    });
    expect(outcome_created).toBe("created");
    expect(
      await read_record({ store_name: person_information_store_name, key: "new-user", validate: validate_person_information }),
    ).toEqual({ user_id: "new-user", content: "seeded" });

    const outcome_written = await mutate_record({
      store_name: person_information_store_name,
      key: "new-user",
      validate: validate_person_information,
      change: (record) => {
        record.content = "updated";
        return "changed";
      },
    });
    expect(outcome_written).toBe("written");
    expect(
      await read_record({ store_name: person_information_store_name, key: "new-user", validate: validate_person_information }),
    ).toEqual({ user_id: "new-user", content: "updated" });

    const outcome_unchanged = await mutate_record({
      store_name: person_information_store_name,
      key: "new-user",
      validate: validate_person_information,
      change: () => "unchanged",
    });
    expect(outcome_unchanged).toBe("unchanged");
    expect(
      await read_record({ store_name: person_information_store_name, key: "new-user", validate: validate_person_information }),
    ).toEqual({ user_id: "new-user", content: "updated" });
  });

  it("a browser-raised request error from a put_record whose record lacks the store's key path rejects with the browser's own error, calls no handler, and nothing lands", async () => {
    const received: Storage_failure[] = [];
    register_storage_failure_handler((failure) => received.push(failure));

    let caught: unknown;
    try {
      await put_record({
        store_name: person_information_store_name,
        record: { content: "no user_id here" } as unknown as Test_person_information,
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

describe("database_seam — index reads", () => {
  beforeEach(async () => {
    await reset_database();
    clear_storage_failure_handler();
    await put_record({
      store_name: conversations_store_name,
      record: { conversation_id: "c1", user_id: "alice", title: "first" },
      validate: validate_test_conversation,
    });
    await put_record({
      store_name: conversations_store_name,
      record: { conversation_id: "c2", user_id: "bob", title: "second" },
      validate: validate_test_conversation,
    });
  });

  it("raises instead of returning every user's records when the index key is unusable", async () => {
    await expect(
      read_records_by_index_key({
        store_name: conversations_store_name,
        index_name: conversations_by_user_index_name,
        index_key: "",
        validate: validate_test_conversation,
      }),
    ).rejects.toBeInstanceOf(Storage_failure);
  });

  it("returns only the given key's records when the index key is valid", async () => {
    const records = await read_records_by_index_key({
      store_name: conversations_store_name,
      index_name: conversations_by_user_index_name,
      index_key: "alice",
      validate: validate_test_conversation,
    });
    expect(records).toEqual([{ conversation_id: "c1", user_id: "alice", title: "first" }]);
  });

  it("count_records_by_index_key counts one key's records only", async () => {
    expect(
      await count_records_by_index_key({
        store_name: conversations_store_name,
        index_name: conversations_by_user_index_name,
        index_key: "alice",
      }),
    ).toBe(1);
    expect(
      await count_records_by_index_key({
        store_name: conversations_store_name,
        index_name: conversations_by_user_index_name,
        index_key: "bob",
      }),
    ).toBe(1);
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
            record: { user_id: "u1", content: "hello" },
            validate: validate_person_information,
          });
          throw thrown_error;
        },
      }),
    ).rejects.toBe(thrown_error);

    expect(
      await read_record({ store_name: person_information_store_name, key: "u1", validate: validate_person_information }),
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
            record: { user_id: "u10", content: "hello" },
            validate: validate_person_information,
          });
          handle.get_record({
            store_name: person_information_store_name,
            key: "u10",
            validate: validate_person_information,
            receive_record: () => {
              throw thrown_error;
            },
          });
        },
      }),
    ).rejects.toBe(thrown_error);

    expect(
      await read_record({ store_name: person_information_store_name, key: "u10", validate: validate_person_information }),
    ).toBeNull();
  });

  it("a validator failure inside a continuation rejects with the Storage_failure, not the transaction's abort error, and an earlier put in the same transaction did not land", async () => {
    await put_record({
      store_name: person_information_store_name,
      record: { user_id: "u11" },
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
            record: { user_id: "u12", content: "hello" },
            validate: validate_person_information,
          });
          handle.get_record({
            store_name: person_information_store_name,
            key: "u11",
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
      await read_record({ store_name: person_information_store_name, key: "u12", validate: validate_person_information }),
    ).toBeNull();
  });

  it("the handle's sequence works: a get_record continuation issues a put_record, whose transaction then commits", async () => {
    await run_storage_transaction({
      store_names: [person_information_store_name],
      operate: (handle) => {
        handle.get_record({
          store_name: person_information_store_name,
          key: "u20",
          validate: validate_person_information,
          receive_record: (record) => {
            expect(record).toBeNull();
            handle.put_record({
              store_name: person_information_store_name,
              record: { user_id: "u20", content: "written from a continuation" },
              validate: validate_person_information,
            });
          },
        });
      },
    });

    expect(
      await read_record({ store_name: person_information_store_name, key: "u20", validate: validate_person_information }),
    ).toEqual({ user_id: "u20", content: "written from a continuation" });
  });

  it("delete_records_with_key_prefix deletes every record of one prefix and leaves the neighbouring prefixes", async () => {
    await put_record({
      store_name: meetings_store_name,
      record: { user_id: "alice", meeting_kind: "meet_otis", note: "a" },
      validate: validate_test_meeting,
    });
    await put_record({
      store_name: meetings_store_name,
      record: { user_id: "alice", meeting_kind: "second_kind", note: "b" },
      validate: validate_test_meeting,
    });
    await put_record({
      store_name: meetings_store_name,
      record: { user_id: "bob", meeting_kind: "meet_otis", note: "c" },
      validate: validate_test_meeting,
    });
    await put_record({
      store_name: meetings_store_name,
      record: { user_id: "alice-second", meeting_kind: "meet_otis", note: "d" },
      validate: validate_test_meeting,
    });

    await run_storage_transaction({
      store_names: [meetings_store_name],
      operate: (handle) => {
        handle.delete_records_with_key_prefix({ store_name: meetings_store_name, key_prefix: ["alice"] });
      },
    });

    expect(
      await read_record({ store_name: meetings_store_name, key: ["alice", "meet_otis"], validate: validate_test_meeting }),
    ).toBeNull();
    expect(
      await read_record({ store_name: meetings_store_name, key: ["alice", "second_kind"], validate: validate_test_meeting }),
    ).toBeNull();
    expect(
      await read_record({ store_name: meetings_store_name, key: ["bob", "meet_otis"], validate: validate_test_meeting }),
    ).toEqual({ user_id: "bob", meeting_kind: "meet_otis", note: "c" });
    expect(
      await read_record({
        store_name: meetings_store_name,
        key: ["alice-second", "meet_otis"],
        validate: validate_test_meeting,
      }),
    ).toEqual({ user_id: "alice-second", meeting_kind: "meet_otis", note: "d" });
  });

  it("get_primary_keys_by_index_key hands back the keys of one index key, and a following delete_record on each removes exactly those records", async () => {
    await put_record({
      store_name: custom_styles_store_name,
      record: { style_id: "s1", user_id: "carol" },
      validate: validate_test_custom_style,
    });
    await put_record({
      store_name: custom_styles_store_name,
      record: { style_id: "s2", user_id: "carol" },
      validate: validate_test_custom_style,
    });
    await put_record({
      store_name: custom_styles_store_name,
      record: { style_id: "s3", user_id: "dave" },
      validate: validate_test_custom_style,
    });

    await run_storage_transaction({
      store_names: [custom_styles_store_name],
      operate: (handle) => {
        handle.get_primary_keys_by_index_key({
          store_name: custom_styles_store_name,
          index_name: custom_styles_by_user_index_name,
          index_key: "carol",
          receive_keys: (keys) => {
            for (const key of keys) handle.delete_record({ store_name: custom_styles_store_name, key });
          },
        });
      },
    });

    expect(
      await read_record({ store_name: custom_styles_store_name, key: "s1", validate: validate_test_custom_style }),
    ).toBeNull();
    expect(
      await read_record({ store_name: custom_styles_store_name, key: "s2", validate: validate_test_custom_style }),
    ).toBeNull();
    expect(
      await read_record({ store_name: custom_styles_store_name, key: "s3", validate: validate_test_custom_style }),
    ).toEqual({ style_id: "s3", user_id: "dave" });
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
      steps: [put_step({ user_id: "u1", content: "first" }), put_step({ user_id: "u2", content: "second" })],
    });

    expect(
      await read_record({ store_name: person_information_store_name, key: "u1", validate: validate_person_information }),
    ).toEqual({ user_id: "u1", content: "first" });
    expect(
      await read_record({ store_name: person_information_store_name, key: "u2", validate: validate_person_information }),
    ).toEqual({ user_id: "u2", content: "second" });
  });

  it("a later step's read-modify-write sees an earlier step's put, because requests are issued in step order", async () => {
    await run_storage_transaction_steps({
      store_names: [person_information_store_name],
      steps: [
        put_step({ user_id: "u1", content: "seeded" }),
        (handle, continue_with) => {
          handle.get_record({
            store_name: person_information_store_name,
            key: "u1",
            validate: validate_person_information,
            receive_record: (record) => {
              handle.put_record({
                store_name: person_information_store_name,
                record: { user_id: "u1", content: `${record?.content ?? ""}, revised` },
                validate: validate_person_information,
              });
              continue_with();
            },
          });
        },
      ],
    });

    expect(
      await read_record({ store_name: person_information_store_name, key: "u1", validate: validate_person_information }),
    ).toEqual({ user_id: "u1", content: "seeded, revised" });
  });

  it("rejects naming the index of a step that never continues, and the transaction commits whatever it already issued", async () => {
    const stalling_step: Storage_transaction_step = () => {
      // Never calls continue_with.
    };
    let caught: unknown;
    try {
      await run_storage_transaction_steps({
        store_names: [person_information_store_name],
        steps: [put_step({ user_id: "u1", content: "issued before the stall" }), stalling_step, put_step({ user_id: "u2", content: "never issued" })],
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toContain("Step 1");
    expect((caught as Error).message).toContain("never continued");
    expect(
      await read_record({ store_name: person_information_store_name, key: "u1", validate: validate_person_information }),
    ).toEqual({ user_id: "u1", content: "issued before the stall" });
    expect(
      await read_record({ store_name: person_information_store_name, key: "u2", validate: validate_person_information }),
    ).toBeNull();
  });

  it("aborts and rejects when a step continues twice, and nothing in that transaction lands", async () => {
    const double_continuing_step: Storage_transaction_step = (handle, continue_with) => {
      handle.put_record({
        store_name: person_information_store_name,
        record: { user_id: "u1", content: "put before the double continue" },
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
      await read_record({ store_name: person_information_store_name, key: "u1", validate: validate_person_information }),
    ).toBeNull();
  });
});
