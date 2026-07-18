import { describe, it, expect } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";

import { compose_tool_bundles, type Tool_bundle } from "@src/otis/tool_composition";

function tool(name: string): Anthropic.Tool {
  return {
    name,
    description: name,
    input_schema: { type: "object", properties: {} },
  } as Anthropic.Tool;
}

function call(name: string): Anthropic.ToolUseBlock {
  return { type: "tool_use", id: "t", name, input: {} } as unknown as Anthropic.ToolUseBlock;
}

describe("compose_tool_bundles", () => {
  it("merges every bundle's tools and routes each call to its owning bundle", async () => {
    const alpha: Tool_bundle = {
      tools: [tool("alpha_one"), tool("alpha_two")],
      dispatch: async (tool_use) => ({ text: `alpha:${tool_use.name}`, is_error: false }),
    };
    const beta: Tool_bundle = {
      tools: [tool("beta_one")],
      dispatch: async (tool_use) => ({ text: `beta:${tool_use.name}`, is_error: false }),
    };

    const { tools, dispatch } = compose_tool_bundles([alpha, beta]);
    expect(tools.map((each) => each.name)).toEqual(["alpha_one", "alpha_two", "beta_one"]);
    expect(await dispatch(call("alpha_two"))).toEqual({ text: "alpha:alpha_two", is_error: false });
    expect(await dispatch(call("beta_one"))).toEqual({ text: "beta:beta_one", is_error: false });
  });

  it("returns a plain error for a tool no bundle claims", async () => {
    const { dispatch } = compose_tool_bundles([]);
    const result = await dispatch(call("ghost"));
    if ("entry" in result) throw new Error("expected a plain result");
    expect(result.is_error).toBe(true);
    expect(result.text).toContain("Unknown tool 'ghost'");
  });

  it("throws when two bundles define the same tool name", () => {
    const bundle: Tool_bundle = {
      tools: [tool("dup")],
      dispatch: async () => ({ text: "", is_error: false }),
    };
    expect(() => compose_tool_bundles([bundle, bundle])).toThrow("both define a tool named 'dup'");
  });

  it("carries a dispatch-less bundle's tools into the merged list without requiring a dispatcher", () => {
    const native: Tool_bundle = { tools: [tool("web_search")] };
    const custom: Tool_bundle = {
      tools: [tool("notebook_read_page")],
      dispatch: async (tool_use) => ({ text: `custom:${tool_use.name}`, is_error: false }),
    };
    const { tools } = compose_tool_bundles([native, custom]);
    expect(tools.map((each) => each.name)).toEqual(["web_search", "notebook_read_page"]);
  });

  it("reports a dispatch-less tool's call as unknown rather than routing it anywhere", async () => {
    const native: Tool_bundle = { tools: [tool("web_search")] };
    const { dispatch } = compose_tool_bundles([native]);
    const result = await dispatch(call("web_search"));
    if ("entry" in result) throw new Error("expected a plain result");
    expect(result.is_error).toBe(true);
    expect(result.text).toContain("Unknown tool 'web_search'");
  });

  it("still catches a duplicate name when only one of the two bundles has a dispatcher", () => {
    const native: Tool_bundle = { tools: [tool("dup")] };
    const custom: Tool_bundle = { tools: [tool("dup")], dispatch: async () => ({ text: "", is_error: false }) };
    expect(() => compose_tool_bundles([native, custom])).toThrow("both define a tool named 'dup'");
  });
});
