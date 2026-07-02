import { describe, it, expect } from "vitest";

import { assemble_user_context } from "@src/otis/otis_user_context";

describe("assemble_user_context", () => {
  it("is all-null for a brand-new user with no language, notebook, or profile", () => {
    expect(assemble_user_context(null, null, null)).toEqual({
      reserved_page: null,
      notebook_page_titles: null,
      user_situation: null,
      language_hint: null,
    });
  });

  it("carries the language hint even when the notebook and profile are still empty", () => {
    expect(assemble_user_context("english", null, null)).toEqual({
      reserved_page: null,
      notebook_page_titles: null,
      user_situation: null,
      language_hint: "english",
    });
  });

  it("maps the notebook's reserved page, its other page titles, and the situation through", () => {
    const context = assemble_user_context(
      "deutsch",
      {
        user_id: "user-1",
        pages: {
          "Who I'm thinking with": "Likes first principles.",
          "the novel": "A slow-burn mystery in progress.",
        },
      },
      {
        user_id: "user-1",
        user_situation: { location: "a quiet train", description: "calm, headphones on" },
      },
    );
    expect(context.reserved_page).toBe("Likes first principles.");
    expect(context.notebook_page_titles).toEqual(["the novel"]);
    expect(context.user_situation).toEqual({ location: "a quiet train", description: "calm, headphones on" });
    expect(context.language_hint).toBe("deutsch");
  });

  it("reports no dynamic page titles when only the reserved page exists", () => {
    const context = assemble_user_context(
      null,
      { user_id: "user-1", pages: { "Who I'm thinking with": "A working sketch." } },
      null,
    );
    expect(context.reserved_page).toBe("A working sketch.");
    expect(context.notebook_page_titles).toBeNull();
  });
});
