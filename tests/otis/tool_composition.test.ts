import "fake-indexeddb/auto";

import { describe, it, expect, beforeEach } from "vitest";

import type { Tool, Tool_use_block } from "@src/anthropic/anthropic_types";
import { notebook_tool_bundle } from "@src/otis/notebook_tools";
import { person_information_tool_bundle } from "@src/otis/person_information_tool";
import { create_turn_write_set } from "@src/otis/turn_write_set";
import { compose_tool_bundles, otis_tool_bundles, type Tool_bundle } from "@src/otis/tool_composition";

function tool(name: string): Tool {
  return {
    name,
    description: name,
    input_schema: { type: "object", properties: {} },
  } as Tool;
}

function call(name: string, input: Record<string, unknown> = {}): Tool_use_block {
  return { type: "tool_use", id: "t", name, input } as unknown as Tool_use_block;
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

async function reset_database(): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase("otis_dio_personal_data");
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}

describe("otis_tool_bundles", () => {
  beforeEach(async () => {
    await reset_database();
  });

  it("composes the notebook and person-information tools, in order, over a turn write set", async () => {
    const write_set = create_turn_write_set();
    const bundles = otis_tool_bundles(write_set);
    const { tools } = compose_tool_bundles(bundles);

    expect(tools.map((each) => each.name)).toEqual([
      "notebook_page_titles",
      "notebook_read_page",
      "notebook_create_page",
      "notebook_write_page",
      "notebook_delete_page",
      "person_information_write",
    ]);
  });

  it("answers exactly two bundles", async () => {
    const write_set = create_turn_write_set();

    expect(otis_tool_bundles(write_set)).toHaveLength(2);
  });

  it("a notebook_create_page call through notebook_tool_bundle(write_set).dispatch stages the page on the write set", async () => {
    const write_set = create_turn_write_set();

    await notebook_tool_bundle(write_set).dispatch!(call("notebook_create_page", { page_title: "A" }));

    expect(await write_set.read_notebook_pages()).toEqual({ A: "" });
  });

  it("a person_information_write call through person_information_tool_bundle(write_set).dispatch stages exactly one step", async () => {
    const write_set = create_turn_write_set();

    await person_information_tool_bundle(write_set).dispatch!(call("person_information_write", { full_content: "x" }));

    expect(write_set.staged_steps()).toHaveLength(1);
  });
});
