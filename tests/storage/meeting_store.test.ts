import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach, afterEach } from "vitest";

import { build_meeting_turn_record, read_meeting, type Meeting_kind } from "@src/storage/meeting_store";
import { meetings_store_name, open_thinking_machines_database } from "@src/storage/indexed_db";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";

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

  it("the legitimate values pass: a null message_id, an empty messages array, and an empty user_message all read back", async () => {
    await put_raw_record(
      raw_meeting({
        turns: [
          raw_turn({ turn_id: "turn-null-id", message_id: null, user_message: "" }),
          raw_turn({ turn_id: "turn-empty-messages", messages: [] }),
        ],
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
  });

  it("read_meeting('', 'meet_otis') rejects with a Storage_failure — the first component of the compound key is unusable", async () => {
    await expect(read_meeting("", "meet_otis")).rejects.toBeInstanceOf(Storage_failure);
    expect(received_failures).toHaveLength(1);
  });
});
