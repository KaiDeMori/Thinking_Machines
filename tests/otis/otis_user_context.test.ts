import { describe, it, expect } from "vitest";

import { assemble_user_context } from "@src/otis/otis_user_context";
import { person_page_key } from "@src/storage/notebook_store";

describe("assemble_user_context", () => {
  it("is all-null for a brand-new user with no language or notebook", () => {
    expect(assemble_user_context(null, null)).toEqual({
      reserved_page: null,
      notebook_page_titles: null,
      language_hint: null,
    });
  });

  it("carries the language hint even when the notebook is still empty", () => {
    expect(assemble_user_context("english", null)).toEqual({
      reserved_page: null,
      notebook_page_titles: null,
      language_hint: "english",
    });
  });

  it("maps the notebook's reserved page and its other page titles through", () => {
    const context = assemble_user_context("deutsch", {
      user_id: "user-1",
      pages: {
        [person_page_key]: "Likes first principles.",
        "the novel": "A slow-burn mystery in progress.",
      },
    });
    expect(context.reserved_page).toBe("Likes first principles.");
    expect(context.notebook_page_titles).toEqual(["the novel"]);
    expect(context.language_hint).toBe("deutsch");
  });

  it("reports no dynamic page titles when only the reserved page exists", () => {
    const context = assemble_user_context(null, {
      user_id: "user-1",
      pages: { [person_page_key]: "A working sketch." },
    });
    expect(context.reserved_page).toBe("A working sketch.");
    expect(context.notebook_page_titles).toBeNull();
  });
});
