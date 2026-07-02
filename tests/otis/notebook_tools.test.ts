import { describe, it, expect } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";

import { evaluate_notebook_tool } from "@src/otis/notebook_tools";

function call(name: string, input: Record<string, unknown> = {}): Anthropic.ToolUseBlock {
  return { type: "tool_use", id: "t", name, input } as unknown as Anthropic.ToolUseBlock;
}

const reserved_page = "Who I'm thinking with";

describe("evaluate_notebook_tool", () => {
  it("lists page titles, and says so when the notebook is empty", () => {
    expect(evaluate_notebook_tool({}, call("notebook_page_titles")).result).toEqual({
      text: "Your notebook has no pages yet.",
      is_error: false,
    });
    const listed = evaluate_notebook_tool(
      { [reserved_page]: "A sketch.", "the novel": "Notes." },
      call("notebook_page_titles"),
    );
    expect(listed.result.is_error).toBe(false);
    expect(listed.result.text).toContain("- Who I'm thinking with");
    expect(listed.result.text).toContain("- the novel");
  });

  it("reads an existing page and errors on a missing one", () => {
    expect(evaluate_notebook_tool({ [reserved_page]: "A sketch." }, call("notebook_read_page", { page_title: reserved_page })).result).toEqual({
      text: "A sketch.",
      is_error: false,
    });
    const missing = evaluate_notebook_tool({}, call("notebook_read_page", { page_title: "ghost" }));
    expect(missing.result.is_error).toBe(true);
    expect(missing.result.text).toContain("No page titled 'ghost'");
  });

  it("creates a new empty page and refuses a duplicate", () => {
    const created = evaluate_notebook_tool({}, call("notebook_create_page", { page_title: "the novel" }));
    expect(created.result.is_error).toBe(false);
    expect(created.effect).toEqual({ kind: "write", page_title: "the novel", content: "" });

    const duplicate = evaluate_notebook_tool(
      { "the novel": "already here" },
      call("notebook_create_page", { page_title: "the novel" }),
    );
    expect(duplicate.result.is_error).toBe(true);
    expect(duplicate.effect).toEqual({ kind: "none" });
  });

  it("errors with create-before-write guidance when writing a page that does not exist", () => {
    const evaluation = evaluate_notebook_tool(
      {},
      call("notebook_write_page", { page_title: "the novel", full_page_content: "chapter one" }),
    );
    expect(evaluation.result.is_error).toBe(true);
    expect(evaluation.result.text).toContain("Create it first with notebook_create_page");
    expect(evaluation.effect).toEqual({ kind: "none" });
  });

  it("writes an existing page, integrating the whole page", () => {
    const evaluation = evaluate_notebook_tool(
      { "the novel": "old" },
      call("notebook_write_page", { page_title: "the novel", full_page_content: "new whole page" }),
    );
    expect(evaluation.result.is_error).toBe(false);
    expect(evaluation.effect).toEqual({ kind: "write", page_title: "the novel", content: "new whole page" });
  });

  it("always allows writing the seeded reserved page, even before it is listed", () => {
    const evaluation = evaluate_notebook_tool(
      {},
      call("notebook_write_page", { page_title: reserved_page, full_page_content: "integrated read" }),
    );
    expect(evaluation.result.is_error).toBe(false);
    expect(evaluation.effect).toEqual({ kind: "write", page_title: reserved_page, content: "integrated read" });
  });

  it("normalises the reserved-page title, so odd casing or a curly apostrophe still means the one page", () => {
    const off_case = evaluate_notebook_tool(
      {},
      call("notebook_write_page", { page_title: "who i'm thinking with", full_page_content: "read" }),
    );
    expect(off_case.result.is_error).toBe(false);
    expect(off_case.effect).toEqual({ kind: "write", page_title: reserved_page, content: "read" });

    const curly_apostrophe = evaluate_notebook_tool(
      { [reserved_page]: "x" },
      call("notebook_delete_page", { page_title: "Who I’m thinking with" }),
    );
    expect(curly_apostrophe.result.is_error).toBe(true);
    expect(curly_apostrophe.result.text).toContain("can't be deleted");
  });

  it("protects the reserved page from create and delete", () => {
    const create_reserved = evaluate_notebook_tool({ [reserved_page]: "x" }, call("notebook_create_page", { page_title: reserved_page }));
    expect(create_reserved.result.is_error).toBe(true);
    expect(create_reserved.effect).toEqual({ kind: "none" });

    const delete_reserved = evaluate_notebook_tool({ [reserved_page]: "x" }, call("notebook_delete_page", { page_title: reserved_page }));
    expect(delete_reserved.result.is_error).toBe(true);
    expect(delete_reserved.result.text).toContain("can't be deleted");
    expect(delete_reserved.effect).toEqual({ kind: "none" });
  });

  it("deletes an existing dynamic page and errors on a missing one", () => {
    const deleted = evaluate_notebook_tool(
      { [reserved_page]: "x", "the novel": "notes" },
      call("notebook_delete_page", { page_title: "the novel" }),
    );
    expect(deleted.result.is_error).toBe(false);
    expect(deleted.effect).toEqual({ kind: "delete", page_title: "the novel" });

    const missing = evaluate_notebook_tool({}, call("notebook_delete_page", { page_title: "ghost" }));
    expect(missing.result.is_error).toBe(true);
    expect(missing.effect).toEqual({ kind: "none" });
  });

  it("does not treat inherited object keys as existing pages", () => {
    // A page titled like a prototype member must not read as present via `in`.
    const evaluation = evaluate_notebook_tool(
      {},
      call("notebook_write_page", { page_title: "toString", full_page_content: "x" }),
    );
    expect(evaluation.result.is_error).toBe(true);
    expect(evaluation.effect).toEqual({ kind: "none" });
  });
});
