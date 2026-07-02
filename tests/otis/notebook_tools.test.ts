import { describe, it, expect } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";

import { evaluate_notebook_tool } from "@src/otis/notebook_tools";
import { person_page_key, person_page_display_title } from "@src/storage/notebook_store";

function call(name: string, input: Record<string, unknown> = {}): Anthropic.ToolUseBlock {
  return { type: "tool_use", id: "t", name, input } as unknown as Anthropic.ToolUseBlock;
}

describe("evaluate_notebook_tool", () => {
  it("lists page titles, rendering the person page under its display title", () => {
    expect(evaluate_notebook_tool({}, call("notebook_page_titles")).result).toEqual({
      text: "Your notebook has no pages yet.",
      is_error: false,
    });
    const listed = evaluate_notebook_tool(
      { [person_page_key]: "A sketch.", "the novel": "Notes." },
      call("notebook_page_titles"),
    );
    expect(listed.result.is_error).toBe(false);
    expect(listed.result.text).toContain(`- ${person_page_display_title}`);
    expect(listed.result.text).toContain("- the novel");
    expect(listed.result.text).not.toContain(person_page_key);
  });

  it("reads the person page by its display title and errors on a missing page", () => {
    expect(
      evaluate_notebook_tool(
        { [person_page_key]: "A sketch." },
        call("notebook_read_page", { page_title: person_page_display_title }),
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
    expect(evaluation.effect).toEqual({ kind: "write", page_title: "the novel", content: "new whole page" });
  });

  it("writes the person page to its stable key, even before it is listed", () => {
    const evaluation = evaluate_notebook_tool(
      {},
      call("notebook_write_page", {
        page_title: person_page_display_title,
        full_page_content: "integrated read",
      }),
    );
    expect(evaluation.result.is_error).toBe(false);
    expect(evaluation.result.text).toBe(`Wrote '${person_page_display_title}'.`);
    expect(evaluation.effect).toEqual({ kind: "write", page_title: person_page_key, content: "integrated read" });
  });

  it("no longer normalises the title, so odd casing or a curly apostrophe is just an ordinary page", () => {
    const off_case = evaluate_notebook_tool(
      {},
      call("notebook_write_page", { page_title: "who i'm thinking with", full_page_content: "read" }),
    );
    expect(off_case.result.is_error).toBe(true);
    expect(off_case.result.text).toContain("Create it first with notebook_create_page");
    expect(off_case.effect).toEqual({ kind: "none" });

    const curly_apostrophe = evaluate_notebook_tool(
      { "Who I’m thinking with": "x" },
      call("notebook_delete_page", { page_title: "Who I’m thinking with" }),
    );
    expect(curly_apostrophe.result.is_error).toBe(false);
    expect(curly_apostrophe.effect).toEqual({ kind: "delete", page_title: "Who I’m thinking with" });
  });

  it("protects the person page from create and delete, addressed by display title or raw key", () => {
    const create_by_title = evaluate_notebook_tool(
      { [person_page_key]: "x" },
      call("notebook_create_page", { page_title: person_page_display_title }),
    );
    expect(create_by_title.result.is_error).toBe(true);
    expect(create_by_title.effect).toEqual({ kind: "none" });

    const delete_by_title = evaluate_notebook_tool(
      { [person_page_key]: "x" },
      call("notebook_delete_page", { page_title: person_page_display_title }),
    );
    expect(delete_by_title.result.is_error).toBe(true);
    expect(delete_by_title.result.text).toContain("can't be deleted");
    expect(delete_by_title.effect).toEqual({ kind: "none" });

    const delete_by_key = evaluate_notebook_tool(
      { [person_page_key]: "x" },
      call("notebook_delete_page", { page_title: person_page_key }),
    );
    expect(delete_by_key.result.is_error).toBe(true);
    expect(delete_by_key.result.text).toContain("can't be deleted");
    expect(delete_by_key.effect).toEqual({ kind: "none" });
  });

  it("deletes an existing dynamic page and errors on a missing one", () => {
    const deleted = evaluate_notebook_tool(
      { [person_page_key]: "x", "the novel": "notes" },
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
