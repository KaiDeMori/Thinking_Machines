import { describe, it, expect } from "vitest";

import { to_stored_tool_results } from "@src/storage/tool_result_store";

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
