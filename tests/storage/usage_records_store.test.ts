import { describe, it, expect, beforeEach } from "vitest";

import type { Usage } from "@src/anthropic/anthropic_types";
import {
  append_usage_record,
  clear_usage_records,
  read_usage_records,
  type Usage_record,
} from "@src/storage/usage_records_store";

function usage_record(overrides: Partial<Usage_record> = {}): Usage_record {
  return {
    recorded_at: "2026-01-01T00:00:00.000Z",
    purpose: "topic_turn",
    round: 0,
    model: "claude-sonnet-5",
    message_id: "msg_1",
    usage: {
      input_tokens: 100,
      output_tokens: 50,
      cache_read_input_tokens: 0,
      cache_creation_input_tokens: 0,
    } as Usage,
    ...overrides,
  };
}

describe("usage_records_store", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns no records when none have been stored", () => {
    expect(read_usage_records()).toEqual([]);
  });

  it("reads back exactly what was appended, usage preserved verbatim", () => {
    const record = usage_record();
    append_usage_record(record);
    expect(read_usage_records()).toEqual([record]);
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
    clear_usage_records();
    expect(read_usage_records()).toEqual([]);
  });

  it("drops the oldest records once the cap is exceeded, keeping the most recent max_usage_records", () => {
    const max_usage_records = 5000;
    for (let index = 0; index < max_usage_records + 10; index += 1) {
      append_usage_record(usage_record({ message_id: `msg_${index}` }));
    }
    const stored = read_usage_records();
    expect(stored).toHaveLength(max_usage_records);
    expect(stored[0].message_id).toBe("msg_10");
    expect(stored[stored.length - 1].message_id).toBe(`msg_${max_usage_records + 9}`);
  });
});
