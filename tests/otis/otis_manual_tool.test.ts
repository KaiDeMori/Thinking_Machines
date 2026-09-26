import { describe, it, expect } from "vitest";

import type { Tool_use_block } from "@src/anthropic/anthropic_types";
import {
  evaluate_read_otis_manual,
  otis_manual_tool_bundle,
  read_otis_manual_tool,
  read_otis_manual_tool_name,
} from "@src/otis/otis_manual_tool";

function call(name: string): Tool_use_block {
  return { type: "tool_use", id: "t", name, input: {} } as unknown as Tool_use_block;
}

describe("read_otis_manual_tool — definition", () => {
  it("is strict with no input", () => {
    expect(read_otis_manual_tool.name).toBe(read_otis_manual_tool_name);
    expect(read_otis_manual_tool.strict).toBe(true);
    const schema = read_otis_manual_tool.input_schema as {
      properties?: Record<string, unknown>;
      required?: unknown[];
      additionalProperties?: boolean;
    };
    expect(schema.properties).toEqual({});
    expect(schema.required).toEqual([]);
    expect(schema.additionalProperties).toBe(false);
  });

  it("starts with the person-facing framing and carries no end-user wording", () => {
    expect(read_otis_manual_tool.description).toMatch(
      /^Read the manual for this app — the manual the person can open for themselves\./,
    );
    expect(read_otis_manual_tool.description).not.toContain("end-user");
  });
});

describe("evaluate_read_otis_manual", () => {
  it("returns the manual as text, not an error", () => {
    const result = evaluate_read_otis_manual();
    expect(result.is_error).toBe(false);
    expect(result.text.length).toBeGreaterThan(0);
    expect(result.text).toContain("# Otis Manual");
  });
});

describe("otis_manual_tool_bundle", () => {
  it("carries only read_otis_manual and dispatches to the same result", async () => {
    expect(otis_manual_tool_bundle.tools.map((tool) => tool.name)).toEqual([read_otis_manual_tool_name]);
    expect(await otis_manual_tool_bundle.dispatch!(call(read_otis_manual_tool_name))).toEqual(
      evaluate_read_otis_manual(),
    );
  });
});
