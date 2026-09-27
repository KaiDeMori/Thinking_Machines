import { describe, it, expect, beforeEach, afterEach } from "vitest";

import type { Usage } from "@src/anthropic/anthropic_types";
import {
  append_usage_record,
  clear_usage_records,
  read_usage_records,
  usage_records_storage_key,
  validate_usage_record,
  validate_usage_record_ledger,
  type Usage_record,
} from "@src/storage/usage_records_store";
import {
  Storage_failure,
  clear_storage_failure_handler,
  register_storage_failure_handler,
} from "@src/storage/seam/storage_failure";

function usage_record(overrides: Partial<Usage_record> = {}): Usage_record {
  return {
    recorded_at: "2026-01-01T00:00:00.000Z",
    purpose: "call_model",
    round: 0,
    model: "claude-sonnet-5",
    message_id: "msg_1",
    usage: { input_tokens: 1, output_tokens: 2 } as Usage,
    ...overrides,
  };
}

function seed_raw(value: string): void {
  window.localStorage.setItem(usage_records_storage_key, value);
}

function raw_entry(): string | null {
  return window.localStorage.getItem(usage_records_storage_key);
}

describe("usage_records_store", () => {
  let received_failures: Storage_failure[];

  beforeEach(() => {
    window.localStorage.clear();
    received_failures = [];
    register_storage_failure_handler((failure) => received_failures.push(failure));
  });

  afterEach(() => {
    clear_storage_failure_handler();
  });

  it("returns no records when none have been stored", () => {
    expect(read_usage_records()).toEqual([]);
    expect(received_failures).toHaveLength(0);
  });

  it("reads back exactly what was appended, usage preserved verbatim", () => {
    const record = usage_record();
    append_usage_record(record);
    const read_back = read_usage_records();
    expect(read_back).toEqual([record]);
    expect(read_back[0]!.usage).toEqual(record.usage);
  });

  it("the first append creates the entry holding exactly one record", () => {
    const record = usage_record();
    append_usage_record(record);
    const parsed = JSON.parse(raw_entry() ?? "null");
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toEqual(record);
  });

  it("appends in order across multiple calls", () => {
    const first = usage_record({ message_id: "msg_1" });
    const second = usage_record({ message_id: "msg_2" });
    append_usage_record(first);
    append_usage_record(second);
    expect(read_usage_records()).toEqual([first, second]);
  });

  it("clears all stored records", () => {
    append_usage_record(usage_record());
    append_usage_record(usage_record({ message_id: "msg_2" }));
    clear_usage_records();
    expect(raw_entry()).toBeNull();
    expect(read_usage_records()).toEqual([]);
  });

  it("conversation_id is present exactly when it was written", () => {
    append_usage_record(usage_record({ conversation_id: "c1" }));
    append_usage_record(usage_record({ message_id: "msg_2" }));
    const parsed = JSON.parse(raw_entry() ?? "null") as Array<Record<string, unknown>>;
    expect(Object.keys(parsed[1]!).sort()).toEqual([
      "message_id",
      "model",
      "purpose",
      "recorded_at",
      "round",
      "usage",
    ]);
    expect(parsed[0]!.conversation_id).toBe("c1");
  });

  it("the stored key order survives a rewrite", () => {
    append_usage_record(usage_record({ conversation_id: "c1" }));
    append_usage_record(usage_record({ message_id: "msg_2" }));
    const parsed = JSON.parse(raw_entry() ?? "null") as Array<Record<string, unknown>>;
    expect(Object.keys(parsed[0]!)).toEqual([
      "recorded_at",
      "purpose",
      "conversation_id",
      "round",
      "model",
      "message_id",
      "usage",
    ]);
  });

  it("M3: an unparseable ledger raises on append and does not replace it with a one-record list", () => {
    seed_raw("{");

    let caught: unknown;
    try {
      append_usage_record(usage_record());
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect(received_failures).toHaveLength(1);
    expect(raw_entry()).toBe("{");
  });

  it("an unparseable ledger raises on the read", () => {
    seed_raw("{");

    let caught: unknown;
    try {
      read_usage_records();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain("otis_dio_usage_records");
    expect(received_failures).toHaveLength(1);
    expect(raw_entry()).toBe("{");
  });

  it("a ledger that is not an array raises", () => {
    seed_raw(JSON.stringify({ a: 1 }));

    let caught: unknown;
    try {
      read_usage_records();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "record"');
    expect(received_failures).toHaveLength(1);
    expect(raw_entry()).toBe(JSON.stringify({ a: 1 }));
  });

  describe("corruption of a single stored record", () => {
    const cases: Array<{ name: string; damage: (record: Record<string, unknown>) => void; field: string }> = [
      { name: "recorded_at deleted", damage: (r) => delete r.recorded_at, field: "[0].recorded_at" },
      { name: "recorded_at empty string", damage: (r) => (r.recorded_at = ""), field: "[0].recorded_at" },
      { name: "purpose empty string", damage: (r) => (r.purpose = ""), field: "[0].purpose" },
      { name: "purpose a number", damage: (r) => (r.purpose = 5), field: "[0].purpose" },
      { name: "round a string", damage: (r) => (r.round = "0"), field: "[0].round" },
      { name: "round deleted", damage: (r) => delete r.round, field: "[0].round" },
      { name: "model deleted", damage: (r) => delete r.model, field: "[0].model" },
      { name: "message_id empty string", damage: (r) => (r.message_id = ""), field: "[0].message_id" },
      { name: "usage deleted", damage: (r) => delete r.usage, field: "[0].usage" },
      { name: "usage an array", damage: (r) => (r.usage = []), field: "[0].usage" },
      { name: "usage a number", damage: (r) => (r.usage = 5), field: "[0].usage" },
      { name: "conversation_id empty string", damage: (r) => (r.conversation_id = ""), field: "[0].conversation_id" },
      { name: "conversation_id a number", damage: (r) => (r.conversation_id = 5), field: "[0].conversation_id" },
    ];

    for (const test_case of cases) {
      it(`${test_case.name} names ${test_case.field}`, () => {
        const record = usage_record() as unknown as Record<string, unknown>;
        test_case.damage(record);
        const raw = JSON.stringify([record]);
        seed_raw(raw);

        let caught: unknown;
        try {
          read_usage_records();
        } catch (error) {
          caught = error;
        }

        expect(caught).toBeInstanceOf(Storage_failure);
        expect((caught as Storage_failure).message).toContain(`field "${test_case.field}"`);
        expect(received_failures).toHaveLength(1);
        expect(raw_entry()).toBe(raw);
      });
    }
  });

  it("the index in the field path is the record's position", () => {
    const second = usage_record({ message_id: "msg_2" }) as unknown as Record<string, unknown>;
    delete second.model;
    const raw = JSON.stringify([usage_record(), second]);
    seed_raw(raw);

    let caught: unknown;
    try {
      read_usage_records();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "[1].model"');
  });

  it("the write validates too, on the create path", () => {
    let caught: unknown;
    try {
      append_usage_record(usage_record({ model: "" }));
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "[0].model"');
    expect(received_failures).toHaveLength(1);
    expect(raw_entry()).toBeNull();
  });

  it("the write validates too, on the existing-entry path", () => {
    append_usage_record(usage_record());
    const before = raw_entry();

    let caught: unknown;
    try {
      append_usage_record(usage_record({ message_id: "" }));
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Storage_failure);
    expect((caught as Storage_failure).message).toContain('field "[1].message_id"');
    expect(received_failures).toHaveLength(1);
    expect(raw_entry()).toBe(before);
    expect(read_usage_records()).toEqual([usage_record()]);
  });

  it("the legitimate values pass: round zero, an empty usage object, and unknown usage fields", () => {
    const zero_round = usage_record({ round: 0, message_id: "msg_zero" });
    append_usage_record(zero_round);
    expect(read_usage_records()).toContainEqual(zero_round);

    const empty_usage = usage_record({ usage: {} as Usage, message_id: "msg_empty_usage" });
    append_usage_record(empty_usage);
    expect(read_usage_records()).toContainEqual(empty_usage);

    const extra_usage_fields = usage_record({
      usage: { input_tokens: 1, output_tokens: 2, cache_read_input_tokens: 9 } as Usage,
      message_id: "msg_extra_usage",
    });
    append_usage_record(extra_usage_fields);
    const read_back = read_usage_records().find((record) => record.message_id === "msg_extra_usage");
    expect(read_back?.usage).toEqual(extra_usage_fields.usage);

    expect(received_failures).toHaveLength(0);
  });

  it("validate_usage_record and validate_usage_record_ledger are the functions the store reads and writes through", () => {
    const record = usage_record();
    expect(validate_usage_record(record)).toEqual(record);
    expect(validate_usage_record_ledger([record])).toEqual([record]);
  });

  it("names its storage key with the storage prefix", () => {
    expect(usage_records_storage_key).toBe("otis_dio_usage_records");
  });
});
