import { describe, it, expect } from "vitest";

import type { Tool_use_block } from "@src/anthropic/anthropic_types";
import { evaluate_notebook_tool } from "@src/otis/notebook_tools";

function call(name: string, input: Record<string, unknown> = {}): Tool_use_block {
  return { type: "tool_use", id: "t", name, input } as unknown as Tool_use_block;
}

describe("evaluate_notebook_tool", () => {
  it("lists page titles exactly as stored", () => {
    expect(evaluate_notebook_tool({}, call("notebook_page_titles")).result).toEqual({
      text: "Your notebook has no pages yet.",
      is_error: false,
    });
    const listed = evaluate_notebook_tool(
      { "the novel": "Notes.", "tide tables": "Numbers." },
      call("notebook_page_titles"),
    );
    expect(listed.result.is_error).toBe(false);
    expect(listed.result.text).toContain("- the novel");
    expect(listed.result.text).toContain("- tide tables");
  });

  it("reads a page by its exact title and errors on a missing page", () => {
    expect(
      evaluate_notebook_tool(
        { "the novel": "A sketch." },
        call("notebook_read_page", { page_title: "the novel" }),
      ).result,
    ).toEqual({ text: "A sketch.", is_error: false });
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
    expect(evaluation.result.text).toBe("Wrote 'the novel'.");
    expect(evaluation.effect).toEqual({ kind: "write", page_title: "the novel", content: "new whole page" });
  });

  it("addresses a page by its exact title, so a curly apostrophe is just an ordinary page", () => {
    const curly_apostrophe = evaluate_notebook_tool(
      { "Kai’s reading list": "x" },
      call("notebook_delete_page", { page_title: "Kai’s reading list" }),
    );
    expect(curly_apostrophe.result.is_error).toBe(false);
    expect(curly_apostrophe.effect).toEqual({ kind: "delete", page_title: "Kai’s reading list" });
  });

  it("deletes an existing page and errors on a missing one", () => {
    const deleted = evaluate_notebook_tool(
      { "the novel": "notes" },
      call("notebook_delete_page", { page_title: "the novel" }),
    );
    expect(deleted.result.is_error).toBe(false);
    expect(deleted.effect).toEqual({ kind: "delete", page_title: "the novel" });

    const missing = evaluate_notebook_tool({}, call("notebook_delete_page", { page_title: "ghost" }));
    expect(missing.result.is_error).toBe(true);
    expect(missing.effect).toEqual({ kind: "none" });
  });

  it("does not treat inherited object keys as existing pages", () => {
    const evaluation = evaluate_notebook_tool(
      {},
      call("notebook_write_page", { page_title: "toString", full_page_content: "x" }),
    );
    expect(evaluation.result.is_error).toBe(true);
    expect(evaluation.effect).toEqual({ kind: "none" });
  });
});
