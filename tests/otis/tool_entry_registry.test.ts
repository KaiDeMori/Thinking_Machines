import { describe, it, expect } from "vitest";

import { ruse_generator_tool_name } from "@src/otis/ruse_generator_tool";
import { render_entries_to_person } from "@src/otis/tool_entry_registry";
import type { Stored_tool_result } from "@src/storage/tool_result_store";

describe("tool_entry_registry — render_entries_to_person", () => {
  it("renders a ruse_generator entry to its faulty statement", () => {
    const entry: Stored_tool_result = {
      turn_id: "turn-1",
      tool_use_id: "call-1",
      tool_name: ruse_generator_tool_name,
      result: { outcome: "ok", record: { faulty_statement: "F" } },
    };
    expect(render_entries_to_person([entry])).toEqual(["F"]);
  });
});
