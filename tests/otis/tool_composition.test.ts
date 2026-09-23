import { describe, it, expect } from "vitest";

import type { Tool, Tool_use_block } from "@src/anthropic/anthropic_types";
import type { Notebook_effect } from "@src/otis/notebook_tools";
import type { Otis_tool_storage } from "@src/otis/otis_tool_storage";
import { compose_tool_bundles, otis_tool_bundles, type Tool_bundle } from "@src/otis/tool_composition";

function tool(name: string): Tool {
  return {
    name,
    description: name,
    input_schema: { type: "object", properties: {} },
  } as Tool;
}

function call(name: string): Tool_use_block {
  return { type: "tool_use", id: "t", name, input: {} } as unknown as Tool_use_block;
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

interface Fake_tool_storage extends Otis_tool_storage {
  pages: Record<string, string>;
  person_information: string | null;
}

function fake_tool_storage(): Fake_tool_storage {
  return {
    pages: {},
    person_information: null,
    async read_notebook_pages() {
      return this.pages;
    },
    async apply_notebook_effect(_user_id, effect: Notebook_effect) {
      if (effect.kind === "write") this.pages[effect.page_title] = effect.content;
      if (effect.kind === "delete") delete this.pages[effect.page_title];
    },
    async write_person_information(_user_id, content) {
      this.person_information = content;
    },
  };
}

function tool_use(name: string, input: Record<string, unknown>): Tool_use_block {
  return { type: "tool_use", id: "t", name, input } as unknown as Tool_use_block;
}

describe("otis_tool_bundles", () => {
  it("composes the notebook and person-information tools, and routes their calls through the given storage", async () => {
    const storage = fake_tool_storage();
    const { tools, dispatch } = compose_tool_bundles(otis_tool_bundles("u1", storage));

    expect(tools.map((each) => each.name)).toEqual([
      "notebook_page_titles",
      "notebook_read_page",
      "notebook_create_page",
      "notebook_write_page",
      "notebook_delete_page",
      "person_information_write",
    ]);

    await dispatch(tool_use("notebook_create_page", { page_title: "Page" }));
    expect(storage.pages).toEqual({ Page: "" });

    await dispatch(tool_use("person_information_write", { full_content: "a read of the person" }));
    expect(storage.person_information).toBe("a read of the person");
  });
});
