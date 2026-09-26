import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach, afterEach } from "vitest";

import type { Message_param } from "@src/anthropic/anthropic_types";
import { meetings_store_name, open_personal_data_database } from "@src/storage/indexed_db";
import { read_meeting, type Complete_meeting_turn } from "@src/storage/meeting_store";
import { commit_meeting_turn } from "@src/storage/meeting_turn_commit";
import { delete_notebook_page_step, read_notebook, write_notebook_page_step } from "@src/storage/notebook_store";
import { read_person_information, write_person_information_step } from "@src/storage/person_information_store";
import type { Storage_transaction_step } from "@src/storage/seam/database_seam";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";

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
  const database = await open_personal_data_database();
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
  const database = await open_personal_data_database();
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

function turn(overrides: Partial<Complete_meeting_turn> = {}): Complete_meeting_turn {
  return {
    turn_id: "turn-1",
    user_message: "hello",
    wraps: false,
    created_at: "2026-01-01T00:00:00.000Z",
    messages: [{ role: "assistant", content: "hi" } as Message_param],
    message_id: "msg-1",
    ...overrides,
  };
}

const throwing_step: Storage_transaction_step = () => {
  throw new Error("staged step failed");
};

describe("meeting_turn_commit — commit_meeting_turn", () => {
  beforeEach(async () => {
    await reset_database();
  });

  it("with no meeting record, creates the record with the given meeting_kind, wrapped: false, and the given turn", async () => {
    await commit_meeting_turn({
      meeting_kind: "meet_otis",
      turn: turn(),
      closes_meeting: false,
      staged_steps: [],
    });

    const meeting = await read_meeting("meet_otis");
    expect(meeting?.meeting_kind).toBe("meet_otis");
    expect(meeting?.wrapped).toBe(false);
    expect(meeting?.turns).toEqual([turn()]);
  });

  it("the raw record has exactly the keys meeting_kind, wrapped, created_at, and turns", async () => {
    await commit_meeting_turn({
      meeting_kind: "meet_otis",
      turn: turn(),
      closes_meeting: false,
      staged_steps: [],
    });

    const raw = (await get_raw_record("meet_otis")) as Record<string, unknown>;
    expect(Object.keys(raw).sort()).toEqual(["created_at", "meeting_kind", "turns", "wrapped"]);
  });

  it("two commits leave exactly one record in the meetings store, whose turns has length 2", async () => {
    await commit_meeting_turn({
      meeting_kind: "meet_otis",
      turn: turn({ turn_id: "turn-1", user_message: "first" }),
      closes_meeting: false,
      staged_steps: [],
    });

    await commit_meeting_turn({
      meeting_kind: "meet_otis",
      turn: turn({ turn_id: "turn-2", user_message: "second" }),
      closes_meeting: false,
      staged_steps: [],
    });

    const all = await get_all_raw_records();
    expect(all).toHaveLength(1);
    const meeting = await read_meeting("meet_otis");
    expect(meeting?.turns).toEqual([
      turn({ turn_id: "turn-1", user_message: "first" }),
      turn({ turn_id: "turn-2", user_message: "second" }),
    ]);
  });

  it("a commit with closes_meeting: true stores wrapped: true", async () => {
    await commit_meeting_turn({
      meeting_kind: "meet_otis",
      turn: turn(),
      closes_meeting: true,
      staged_steps: [],
    });

    expect((await read_meeting("meet_otis"))?.wrapped).toBe(true);
  });

  it("the stored turn carries the given turn_id, user_message, wraps, created_at, messages, and message_id unchanged", async () => {
    const given_turn = turn({
      turn_id: "turn-x",
      user_message: "exact words",
      wraps: true,
      created_at: "2026-02-02T00:00:00.000Z",
      messages: [
        { role: "user", content: "exact words" },
        { role: "assistant", content: "reply" },
      ],
      message_id: "msg-x",
    });

    await commit_meeting_turn({
      meeting_kind: "meet_otis",
      turn: given_turn,
      closes_meeting: true,
      staged_steps: [],
    });

    expect((await read_meeting("meet_otis"))?.turns[0]).toEqual(given_turn);
  });

  it("a commit whose staged steps are a notebook page write followed by a person-information write stores both, together with the turn", async () => {
    await commit_meeting_turn({
      meeting_kind: "meet_otis",
      turn: turn(),
      closes_meeting: false,
      staged_steps: [write_notebook_page_step("Page", "content"), write_person_information_step("notes")],
    });

    expect((await read_notebook())?.pages).toEqual({ Page: "content" });
    expect(await read_person_information()).toBe("notes");
    expect((await read_meeting("meet_otis"))?.turns).toEqual([turn()]);
  });

  it("a commit whose staged steps write page 'A' then delete page 'A' stores a notebook without page 'A': the staged writes replay in staging order", async () => {
    await commit_meeting_turn({
      meeting_kind: "meet_otis",
      turn: turn(),
      closes_meeting: false,
      staged_steps: [write_notebook_page_step("A", "content"), delete_notebook_page_step("A")],
    });

    expect((await read_notebook())?.pages).toEqual({});
  });

  it("a commit whose staged steps include a step that throws rejects with that step's error, and stores nothing", async () => {
    let caught: unknown;
    try {
      await commit_meeting_turn({
        meeting_kind: "meet_otis",
        turn: turn(),
        closes_meeting: false,
        staged_steps: [write_notebook_page_step("Page", "content"), throwing_step],
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toBe("staged step failed");
    expect(await read_meeting("meet_otis")).toBeNull();
    expect(await read_notebook()).toBeNull();
    expect(await read_person_information()).toBeNull();
  });

  it("a stored meeting whose turn has neither messages nor message_id still reads through read_meeting without error", async () => {
    await put_raw_record({
      meeting_kind: "meet_otis",
      wrapped: false,
      created_at: "2026-01-01T00:00:00.000Z",
      turns: [{ turn_id: "turn-bare", user_message: "hello", wraps: false, created_at: "2026-01-01T00:00:00.000Z" }],
    });

    const meeting = await read_meeting("meet_otis");
    expect(meeting?.turns[0].turn_id).toBe("turn-bare");
    expect(meeting?.turns[0].messages).toBeUndefined();
    expect(meeting?.turns[0].message_id).toBeUndefined();
  });

  it("a commit appending to a stored meeting whose turn has neither messages nor message_id keeps both keys absent on that turn", async () => {
    await put_raw_record({
      meeting_kind: "meet_otis",
      wrapped: false,
      created_at: "2026-01-01T00:00:00.000Z",
      turns: [{ turn_id: "turn-bare", user_message: "hello", wraps: false, created_at: "2026-01-01T00:00:00.000Z" }],
    });

    await commit_meeting_turn({
      meeting_kind: "meet_otis",
      turn: turn({ turn_id: "turn-2" }),
      closes_meeting: false,
      staged_steps: [],
    });

    const raw_meeting = (await get_raw_record("meet_otis")) as { turns: Record<string, unknown>[] };
    expect(raw_meeting.turns).toHaveLength(2);
    expect("messages" in raw_meeting.turns[0]).toBe(false);
    expect("message_id" in raw_meeting.turns[0]).toBe(false);
    expect(raw_meeting.turns[1]).toEqual(turn({ turn_id: "turn-2" }));
  });

  describe("a stored meeting that fails validation", () => {
    let received_failures: Storage_failure[];

    beforeEach(() => {
      received_failures = [];
      register_storage_failure_handler((failure) => received_failures.push(failure));
    });

    afterEach(() => {
      clear_storage_failure_handler();
    });

    it("makes the commit raise a Storage_failure naming the field, calls the halt handler once, and writes nothing", async () => {
      const seed = {
        meeting_kind: "meet_otis",
        wrapped: "false",
        created_at: "2026-01-01T00:00:00.000Z",
        turns: [],
      };
      await put_raw_record(seed);

      let caught: unknown;
      try {
        await commit_meeting_turn({
          meeting_kind: "meet_otis",
          turn: turn(),
          closes_meeting: false,
          staged_steps: [write_notebook_page_step("Page", "content")],
        });
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(Storage_failure);
      expect((caught as Storage_failure).message).toContain('field "wrapped"');
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record("meet_otis")).toEqual(seed);
      expect(await read_notebook()).toBeNull();
    });
  });
});
