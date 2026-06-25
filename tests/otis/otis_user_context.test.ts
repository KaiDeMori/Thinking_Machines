import { describe, it, expect } from "vitest";

import { assemble_user_context } from "@src/otis/otis_user_context";

describe("assemble_user_context", () => {
  it("is all-null for a brand-new user with no language and no profile", () => {
    expect(assemble_user_context(null, null)).toEqual({
      character_sheet: null,
      user_situation: null,
      language_hint: null,
    });
  });

  it("carries the language hint even when the profile is still empty", () => {
    expect(assemble_user_context("english", null)).toEqual({
      character_sheet: null,
      user_situation: null,
      language_hint: "english",
    });
  });

  it("maps the profile's character sheet and situation through", () => {
    const context = assemble_user_context("deutsch", {
      user_id: "user-1",
      character_sheet: "Likes first principles.",
      user_situation: { location: "a quiet train", description: "calm, headphones on" },
    });
    expect(context.character_sheet).toBe("Likes first principles.");
    expect(context.user_situation).toEqual({ location: "a quiet train", description: "calm, headphones on" });
    expect(context.language_hint).toBe("deutsch");
  });
});
