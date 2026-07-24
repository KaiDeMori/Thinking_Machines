import { describe, it, expect } from "vitest";

import { evaluate_person_information_tool } from "@src/otis/person_information_tool";
import type { Tool_use_block } from "@src/anthropic/anthropic_types";
import { person_information_heading } from "@src/storage/person_information_store";

function call(name: string, input: Record<string, unknown> = {}): Tool_use_block {
  return { type: "tool_use", id: "t", name, input } as unknown as Tool_use_block;
}

describe("evaluate_person_information_tool", () => {
  it("writes the whole read of the person", () => {
    const evaluation = evaluate_person_information_tool(
      call("person_information_write", { full_content: "Likes first principles." }),
    );
    expect(evaluation.result.is_error).toBe(false);
    expect(evaluation.result.text).toContain(person_information_heading);
    expect(evaluation.effect).toEqual({ kind: "write", content: "Likes first principles." });
  });

  it("accepts an empty write, since the record is born empty", () => {
    const evaluation = evaluate_person_information_tool(
      call("person_information_write", { full_content: "" }),
    );
    expect(evaluation.result.is_error).toBe(false);
    expect(evaluation.effect).toEqual({ kind: "write", content: "" });
  });

  it("errors and writes nothing when full_content is missing", () => {
    const evaluation = evaluate_person_information_tool(call("person_information_write", {}));
    expect(evaluation.result.is_error).toBe(true);
    expect(evaluation.effect).toEqual({ kind: "none" });
  });

  it("rejects an unrelated tool name", () => {
    const evaluation = evaluate_person_information_tool(
      call("notebook_write_page", { full_content: "x" }),
    );
    expect(evaluation.result.is_error).toBe(true);
    expect(evaluation.effect).toEqual({ kind: "none" });
  });
});
