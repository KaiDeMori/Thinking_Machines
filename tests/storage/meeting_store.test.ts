import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach, afterEach } from "vitest";

import {
  build_meeting_turn_record,
  read_meeting,
  append_meeting_turn,
  store_meeting_reply,
  Meeting_turn_absent_error,
  type Meeting_kind,
} from "@src/storage/meeting_store";
import { meetings_store_name, open_thinking_machines_database } from "@src/storage/indexed_db";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";
import type { Message_param } from "@src/anthropic/anthropic_types";

describe("meeting_store — build_meeting_turn_record", () => {
  it("persists the user's words immediately, with the reply still open", () => {
    const turn = build_meeting_turn_record("(I sit down on the rock beside you.)", false);
    expect(turn.user_message).toBe("(I sit down on the rock beside you.)");
    expect(turn.wraps).toBe(false);
    expect(turn.turn_id).not.toBe("");
    expect(turn.created_at).not.toBe("");
    expect(turn.messages).toBeUndefined();
    expect(turn.message_id).toBeUndefined();
  });

  it("carries the closing-message marker, so an interrupted close resumes as a pending wrap", () => {
    expect(build_meeting_turn_record("I'm ready to begin.", true).wraps).toBe(true);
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

async function put_raw_record(record: unknown): Promise<void> {
  const database = await open_thinking_machines_database();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(meetings_store_name, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.objectStore(meetings_store_name).put(record);
    });
  } finally {
    database.close();
  }
}

async function get_raw_record(key: IDBValidKey): Promise<unknown> {
  const database = await open_thinking_machines_database();
  try {
    return await new Promise<unknown>((resolve, reject) => {
      const transaction = database.transaction(meetings_store_name, "readonly");
      const request = transaction.objectStore(meetings_store_name).get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

async function get_all_raw_records(): Promise<unknown[]> {
  const database = await open_thinking_machines_database();
  try {
    return await new Promise<unknown[]>((resolve, reject) => {
      const transaction = database.transaction(meetings_store_name, "readonly");
      const request = transaction.objectStore(meetings_store_name).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

function raw_turn(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    turn_id: "turn-1",
    user_message: "hello",
    wraps: false,
    created_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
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

async function expect_meeting_turn_absent_error(
  promise: Promise<unknown>,
  user_id: string,
  turn_id: string,
): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(Meeting_turn_absent_error);
  expect(caught).not.toBeInstanceOf(Storage_failure);
  expect((caught as Meeting_turn_absent_error).message).toContain(`"${turn_id}"`);
  expect((caught as Meeting_turn_absent_error).message).toContain(`"${user_id}"`);
}

describe("meeting_store — database", () => {
  let received_failures: Storage_failure[];

  beforeEach(async () => {
    await reset_database();
    received_failures = [];
    register_storage_failure_handler((failure) => received_failures.push(failure));
  });

  afterEach(() => {
    clear_storage_failure_handler();
  });

  it("read_meeting is null when nothing is stored, and the halt handler is not called", async () => {
    expect(await read_meeting("u1", "meet_otis")).toBeNull();
    expect(received_failures).toHaveLength(0);
  });

  it("the first append creates the meeting, stored with exactly its five fields", async () => {
    const turn = build_meeting_turn_record("Hello", false);
    await append_meeting_turn("u1", "meet_otis", turn);

    const meeting = await read_meeting("u1", "meet_otis");
    expect(meeting?.user_id).toBe("u1");
    expect(meeting?.meeting_kind).toBe("meet_otis");
    expect(meeting?.wrapped).toBe(false);
    expect(meeting?.created_at).not.toBe("");
    expect(meeting?.turns).toEqual([turn]);

    const raw = (await get_raw_record(["u1", "meet_otis"])) as Record<string, unknown>;
    expect(Object.keys(raw).sort()).toEqual(["created_at", "meeting_kind", "turns", "user_id", "wrapped"]);
  });

  it("a second append leaves two turns in order", async () => {
    const first_turn = build_meeting_turn_record("First", false);
    const second_turn = build_meeting_turn_record("Second", false);
    await append_meeting_turn("u1", "meet_otis", first_turn);
    await append_meeting_turn("u1", "meet_otis", second_turn);

    expect((await read_meeting("u1", "meet_otis"))?.turns).toEqual([first_turn, second_turn]);
  });

  describe("store_meeting_reply", () => {
    it("sets the reply without wrapping when no wrap argument is given", async () => {
      await put_raw_record(raw_meeting({ turns: [raw_turn({ turn_id: "turn-real" })] }));
      const messages: Message_param[] = [{ role: "user", content: "x" }];

      await store_meeting_reply("u1", "meet_otis", "turn-real", { messages, message_id: "m1" });

      const meeting = await read_meeting("u1", "meet_otis");
      expect(meeting?.turns[0].messages).toEqual(messages);
      expect(meeting?.turns[0].message_id).toBe("m1");
      expect(meeting?.wrapped).toBe(false);
    });

    it("with the wrap argument true sets wrapped in the same write, and the turn carries its reply", async () => {
      await put_raw_record(raw_meeting({ turns: [raw_turn({ turn_id: "turn-real" })] }));
      const messages: Message_param[] = [{ role: "user", content: "x" }];

      await store_meeting_reply("u1", "meet_otis", "turn-real", { messages, message_id: "m1" }, true);

      const meeting = await read_meeting("u1", "meet_otis");
      expect(meeting?.wrapped).toBe(true);
      expect(meeting?.turns[0].messages).toEqual(messages);
      expect(meeting?.turns[0].message_id).toBe("m1");
    });

    it("rejects with a Meeting_turn_absent_error when the turn_id is not in the meeting, not a Storage_failure, leaving the meeting unchanged", async () => {
      const seed = raw_meeting({ turns: [raw_turn({ turn_id: "turn-real" })] });
      await put_raw_record(seed);

      await expect_meeting_turn_absent_error(
        store_meeting_reply("u1", "meet_otis", "turn-missing", { messages: [], message_id: null }),
        "u1",
        "turn-missing",
      );

      expect(received_failures).toHaveLength(0);
      expect(await get_raw_record(["u1", "meet_otis"])).toEqual(seed);
    });

    it("rejects with a Meeting_turn_absent_error for a user with no meeting record, and the created record is not written either", async () => {
      await expect_meeting_turn_absent_error(
        store_meeting_reply("u1", "meet_otis", "turn-missing", { messages: [], message_id: null }),
        "u1",
        "turn-missing",
      );

      expect(received_failures).toHaveLength(0);
      expect(await get_all_raw_records()).toEqual([]);
    });
  });

  it("the optional fields stay absent through a mutate, so the persisted shape does not change", async () => {
    await put_raw_record(raw_meeting({ turns: [raw_turn({ turn_id: "turn-first" })] }));

    await append_meeting_turn("u1", "meet_otis", build_meeting_turn_record("Second", false));

    const raw = (await get_raw_record(["u1", "meet_otis"])) as Record<string, unknown>;
    const first_turn = (raw.turns as Record<string, unknown>[])[0];
    expect(Object.keys(first_turn).sort()).toEqual(["created_at", "turn_id", "user_message", "wraps"]);
  });

  it("the legitimate values pass: a null message_id, an empty messages array, and an empty user_message all read back", async () => {
    await put_raw_record(
      raw_meeting({
        turns: [raw_turn({ turn_id: "turn-null-id", message_id: null, user_message: "" }), raw_turn({ turn_id: "turn-empty-messages", messages: [] })],
      }),
    );

    const meeting = await read_meeting("u1", "meet_otis");
    expect(meeting?.turns[0].message_id).toBeNull();
    expect(meeting?.turns[0].user_message).toBe("");
    expect(meeting?.turns[1].messages).toEqual([]);
  });

  describe("validation", () => {
    it("a stored meeting whose meeting_kind is outside the allowed list raises a Storage_failure naming field \"meeting_kind\"", async () => {
      const seed = raw_meeting({ meeting_kind: "meet_someone" });
      await put_raw_record(seed);

      // The compound key is derived from meeting_kind itself, so the corrupted record is stored under "meet_someone" and has to be looked up under that same value.
      await expect_storage_failure_naming_field(
        read_meeting("u1", "meet_someone" as unknown as Meeting_kind),
        "meeting_kind",
      );
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["u1", "meet_someone"])).toEqual(seed);
    });

    it("a stored meeting whose wrapped is the string \"false\" raises a Storage_failure naming field \"wrapped\"", async () => {
      const seed = raw_meeting({ wrapped: "false" });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_meeting("u1", "meet_otis"), "wrapped");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["u1", "meet_otis"])).toEqual(seed);
    });

    it("a stored meeting whose turns is an object raises a Storage_failure naming field \"turns\"", async () => {
      const seed = raw_meeting({ turns: {} });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_meeting("u1", "meet_otis"), "turns");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["u1", "meet_otis"])).toEqual(seed);
    });

    it("a stored meeting whose created_at is missing raises a Storage_failure naming field \"created_at\"", async () => {
      const seed = raw_meeting();
      delete seed.created_at;
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_meeting("u1", "meet_otis"), "created_at");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["u1", "meet_otis"])).toEqual(seed);
    });

    it("a stored meeting whose first turn has no turn_id raises a Storage_failure naming field \"turns[0].turn_id\"", async () => {
      const first_turn = raw_turn();
      delete first_turn.turn_id;
      const seed = raw_meeting({ turns: [first_turn] });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_meeting("u1", "meet_otis"), "turns[0].turn_id");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["u1", "meet_otis"])).toEqual(seed);
    });

    it("a stored meeting whose first turn has no wraps raises a Storage_failure naming field \"turns[0].wraps\"", async () => {
      const first_turn = raw_turn();
      delete first_turn.wraps;
      const seed = raw_meeting({ turns: [first_turn] });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_meeting("u1", "meet_otis"), "turns[0].wraps");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["u1", "meet_otis"])).toEqual(seed);
    });

    it("a stored meeting whose first turn's messages is an object raises a Storage_failure naming field \"turns[0].messages\"", async () => {
      const seed = raw_meeting({ turns: [raw_turn({ messages: {} })] });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_meeting("u1", "meet_otis"), "turns[0].messages");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["u1", "meet_otis"])).toEqual(seed);
    });

    it("a stored meeting whose first turn's message_id is a number raises a Storage_failure naming field \"turns[0].message_id\"", async () => {
      const seed = raw_meeting({ turns: [raw_turn({ message_id: 5 })] });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_meeting("u1", "meet_otis"), "turns[0].message_id");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["u1", "meet_otis"])).toEqual(seed);
    });

    it("a stored meeting whose second turn's user_message is a number raises a Storage_failure naming field \"turns[1].user_message\"", async () => {
      const seed = raw_meeting({
        turns: [raw_turn({ turn_id: "turn-0" }), raw_turn({ turn_id: "turn-1", user_message: 5 })],
      });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_meeting("u1", "meet_otis"), "turns[1].user_message");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["u1", "meet_otis"])).toEqual(seed);
    });

    it("the write refuses a damaged meeting: appending a turn over a meeting whose wrapped is the string \"false\" raises a Storage_failure naming field \"wrapped\", with nothing written", async () => {
      const seed = raw_meeting({ wrapped: "false" });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(
        append_meeting_turn("u1", "meet_otis", build_meeting_turn_record("Hello", false)),
        "wrapped",
      );
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["u1", "meet_otis"])).toEqual(seed);
    });
  });

  it("read_meeting('', 'meet_otis') rejects with a Storage_failure — the first component of the compound key is unusable", async () => {
    await expect(read_meeting("", "meet_otis")).rejects.toBeInstanceOf(Storage_failure);
    expect(received_failures).toHaveLength(1);
  });
});
