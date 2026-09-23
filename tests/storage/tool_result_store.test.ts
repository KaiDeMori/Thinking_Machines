import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach, afterEach } from "vitest";

import {
  put_tool_results_step,
  to_stored_tool_results,
  read_tool_results_for_turns,
  type Stored_tool_result_outcome,
} from "@src/storage/tool_result_store";
import { tool_results_store_name, open_thinking_machines_database } from "@src/storage/indexed_db";
import { run_storage_transaction_steps } from "@src/storage/seam/database_seam";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";

// Mirrors the removed single-operation write_tool_results_for_turn: put_tool_results_step is now run directly, the way commit_conversation_turn runs it as one step among several.
async function write_tool_results_for_turn(
  turn_id: string,
  entries: Parameters<typeof to_stored_tool_results>[1],
): Promise<void> {
  await run_storage_transaction_steps({
    store_names: [tool_results_store_name],
    steps: [put_tool_results_step(to_stored_tool_results(turn_id, entries))],
  });
}

describe("tool_result_store — to_stored_tool_results", () => {
  it("zips the turn id onto every entry, keyed by the tool's real tool_use_id", () => {
    const records = to_stored_tool_results("turn-1", [
      {
        tool_use_id: "toolu_1",
        tool_name: "ruse_generator",
        result: { outcome: "ok", record: { faulty_statement: "faulty" } },
      },
    ]);
    expect(records).toEqual([
      {
        turn_id: "turn-1",
        tool_use_id: "toolu_1",
        tool_name: "ruse_generator",
        result: { outcome: "ok", record: { faulty_statement: "faulty" } },
      },
    ]);
  });

  it("preserves call order across several entries", () => {
    const records = to_stored_tool_results("turn-1", [
      { tool_use_id: "a", tool_name: "tool_a", result: { outcome: "ok", record: {} } },
      { tool_use_id: "b", tool_name: "tool_b", result: { outcome: "error", status: "failed" } },
    ]);
    expect(records.map((record) => record.tool_use_id)).toEqual(["a", "b"]);
  });

  it("maps no entries to no records", () => {
    expect(to_stored_tool_results("turn-1", [])).toEqual([]);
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
      const transaction = database.transaction(tool_results_store_name, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.objectStore(tool_results_store_name).put(record);
    });
  } finally {
    database.close();
  }
}

async function get_raw_record(key: IDBValidKey): Promise<unknown> {
  const database = await open_thinking_machines_database();
  try {
    return await new Promise<unknown>((resolve, reject) => {
      const transaction = database.transaction(tool_results_store_name, "readonly");
      const request = transaction.objectStore(tool_results_store_name).get(key);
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
      const transaction = database.transaction(tool_results_store_name, "readonly");
      const request = transaction.objectStore(tool_results_store_name).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

function raw_tool_result(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    turn_id: "t1",
    tool_use_id: "tool-1",
    tool_name: "tool",
    result: { outcome: "ok", record: {} },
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

describe("tool_result_store — database", () => {
  let received_failures: Storage_failure[];

  beforeEach(async () => {
    await reset_database();
    received_failures = [];
    register_storage_failure_handler((failure) => received_failures.push(failure));
  });

  afterEach(() => {
    clear_storage_failure_handler();
  });

  it("read_tool_results_for_turns([]) resolves to an empty map, and the halt handler is not called", async () => {
    const result = await read_tool_results_for_turns([]);
    expect(result.size).toBe(0);
    expect(received_failures).toHaveLength(0);
  });

  it("a turn with no rows is absent from the map, not present with an empty list", async () => {
    const result = await read_tool_results_for_turns(["t1"]);
    expect(result.has("t1")).toBe(false);
  });

  it("a round trip returns the written entries under their turn id", async () => {
    await write_tool_results_for_turn("t1", [
      { tool_use_id: "tool-1", tool_name: "tool_a", result: { outcome: "ok", record: { x: 1 } } },
      { tool_use_id: "tool-2", tool_name: "tool_b", result: { outcome: "error", status: "failed" } },
    ]);

    const rows = (await read_tool_results_for_turns(["t1"])).get("t1");
    expect(rows).toHaveLength(2);
    for (const row of rows!) expect(row.turn_id).toBe("t1");
    expect(rows!.map((row) => row.tool_use_id).sort()).toEqual(["tool-1", "tool-2"]);
    expect(rows!.find((row) => row.tool_use_id === "tool-1")?.tool_name).toBe("tool_a");
    expect(rows!.find((row) => row.tool_use_id === "tool-1")?.result).toEqual({ outcome: "ok", record: { x: 1 } });
    expect(rows!.find((row) => row.tool_use_id === "tool-2")?.result).toEqual({ outcome: "error", status: "failed" });
  });

  it("write_tool_results_for_turn([]) writes nothing", async () => {
    await write_tool_results_for_turn("t1", []);
    expect(await get_all_raw_records()).toEqual([]);
  });

  it("one read over several turn ids returns only the turns that have rows, with no row under another turn's id", async () => {
    await put_raw_record(raw_tool_result({ turn_id: "t1", tool_use_id: "tool-1" }));
    await put_raw_record(raw_tool_result({ turn_id: "t1", tool_use_id: "tool-2" }));
    await put_raw_record(raw_tool_result({ turn_id: "t2", tool_use_id: "tool-3" }));

    const result = await read_tool_results_for_turns(["t1", "t2", "t3"]);

    expect(result.get("t1")).toHaveLength(2);
    expect(result.get("t2")).toHaveLength(1);
    expect(result.has("t3")).toBe(false);
  });

  it("the write is one transaction: a rejected entry rolls back the entries already put", async () => {
    const entries = [
      { tool_use_id: "tool-1", tool_name: "tool", result: { outcome: "ok", record: {} } as Stored_tool_result_outcome },
      {
        tool_use_id: "tool-2",
        tool_name: "tool",
        result: { outcome: "maybe" } as unknown as Stored_tool_result_outcome,
      },
    ];

    await expect_storage_failure_naming_field(write_tool_results_for_turn("t1", entries), "result.outcome");
    expect(received_failures).toHaveLength(1);
    expect(await get_all_raw_records()).toEqual([]);
  });

  describe("validation", () => {
    it("a stored row whose result is missing raises a Storage_failure naming field \"result\"", async () => {
      const seed = raw_tool_result();
      delete seed.result;
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_tool_results_for_turns(["t1"]), "result");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["t1", "tool-1"])).toEqual(seed);
    });

    it("a stored row whose result is a string raises a Storage_failure naming field \"result\"", async () => {
      const seed = raw_tool_result({ result: "not an object" });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_tool_results_for_turns(["t1"]), "result");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["t1", "tool-1"])).toEqual(seed);
    });

    it("a stored row whose result.outcome is outside the allowed list raises a Storage_failure naming field \"result.outcome\"", async () => {
      const seed = raw_tool_result({ result: { outcome: "maybe" } });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_tool_results_for_turns(["t1"]), "result.outcome");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["t1", "tool-1"])).toEqual(seed);
    });

    it("a stored row with outcome \"ok\" and no record raises a Storage_failure naming field \"result.record\"", async () => {
      const seed = raw_tool_result({ result: { outcome: "ok" } });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_tool_results_for_turns(["t1"]), "result.record");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["t1", "tool-1"])).toEqual(seed);
    });

    it("a stored row with outcome \"ok\" and record as an array raises a Storage_failure naming field \"result.record\"", async () => {
      const seed = raw_tool_result({ result: { outcome: "ok", record: [] } });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_tool_results_for_turns(["t1"]), "result.record");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["t1", "tool-1"])).toEqual(seed);
    });

    it("a stored row with outcome \"error\" and status as a number raises a Storage_failure naming field \"result.status\"", async () => {
      const seed = raw_tool_result({ result: { outcome: "error", status: 7 } });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_tool_results_for_turns(["t1"]), "result.status");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["t1", "tool-1"])).toEqual(seed);
    });

    it("a stored row with outcome \"error\" and detail as an array raises a Storage_failure naming field \"result.detail\"", async () => {
      const seed = raw_tool_result({ result: { outcome: "error", detail: [] } });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_tool_results_for_turns(["t1"]), "result.detail");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["t1", "tool-1"])).toEqual(seed);
    });

    it("a stored row whose tool_name is the empty string raises a Storage_failure naming field \"tool_name\"", async () => {
      const seed = raw_tool_result({ tool_name: "" });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_tool_results_for_turns(["t1"]), "tool_name");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["t1", "tool-1"])).toEqual(seed);
    });

    it("a stored row whose tool_name is missing raises a Storage_failure naming field \"tool_name\"", async () => {
      const seed = raw_tool_result();
      delete seed.tool_name;
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_tool_results_for_turns(["t1"]), "tool_name");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["t1", "tool-1"])).toEqual(seed);
    });

    it("a stored row whose tool_use_id is the empty string raises a Storage_failure naming field \"tool_use_id\"", async () => {
      const seed = raw_tool_result({ tool_use_id: "" });
      await put_raw_record(seed);

      await expect_storage_failure_naming_field(read_tool_results_for_turns(["t1"]), "tool_use_id");
      expect(received_failures).toHaveLength(1);
      expect(await get_raw_record(["t1", ""])).toEqual(seed);
    });
  });

  it("the legitimate arms pass, asserted on the stored keys after a round trip", async () => {
    await write_tool_results_for_turn("t1", [
      { tool_use_id: "ok-empty", tool_name: "tool", result: { outcome: "ok", record: {} } },
      { tool_use_id: "error-bare", tool_name: "tool", result: { outcome: "error" } },
      { tool_use_id: "error-full", tool_name: "tool", result: { outcome: "error", status: "x", detail: "y" } },
    ]);

    const rows = (await read_tool_results_for_turns(["t1"])).get("t1")!;
    const by_id = new Map(rows.map((row) => [row.tool_use_id, row]));

    expect(Object.keys(by_id.get("ok-empty")!.result).sort()).toEqual(["outcome", "record"]);
    expect(Object.keys(by_id.get("error-bare")!.result)).toEqual(["outcome"]);
    expect(Object.keys(by_id.get("error-full")!.result).sort()).toEqual(["detail", "outcome", "status"]);
  });

  it("read_tool_results_for_turns(['']) rejects with a Storage_failure, and the halt handler was called once", async () => {
    await expect(read_tool_results_for_turns([""])).rejects.toBeInstanceOf(Storage_failure);
    expect(received_failures).toHaveLength(1);
  });
});
