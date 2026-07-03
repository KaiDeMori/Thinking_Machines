import { describe, it, expect } from "vitest";

import { assemble_user_context } from "@src/otis/otis_user_context";

describe("assemble_user_context", () => {
  it("is all-null for a brand-new user with no language, notebook, or person information", () => {
    expect(assemble_user_context(null, null, null)).toEqual({
      person_information: null,
      notebook_page_titles: null,
      language_hint: null,
    });
  });

  it("carries the language hint even when nothing else is known yet", () => {
    expect(assemble_user_context("english", null, null)).toEqual({
      person_information: null,
      notebook_page_titles: null,
      language_hint: "english",
    });
  });

  it("maps the person information and every notebook page title through", () => {
    const context = assemble_user_context("deutsch", "Likes first principles.", {
      user_id: "user-1",
      pages: {
        "the novel": "A slow-burn mystery in progress.",
        "tide tables": "Numbers we keep returning to.",
      },
    });
    expect(context.person_information).toBe("Likes first principles.");
    expect(context.notebook_page_titles).toEqual(["the novel", "tide tables"]);
    expect(context.language_hint).toBe("deutsch");
  });

  it("reports no page titles for an empty notebook, but still carries person information", () => {
    const context = assemble_user_context(null, "A working sketch.", {
      user_id: "user-1",
      pages: {},
    });
    expect(context.person_information).toBe("A working sketch.");
    expect(context.notebook_page_titles).toBeNull();
  });
});
