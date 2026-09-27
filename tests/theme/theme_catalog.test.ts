import { describe, it, expect } from "vitest";

import { resolve_theme_id, theme_ids, theme_option_lines } from "@src/theme/theme_catalog";

describe("theme_catalog — theme_option_lines", () => {
  it("holds the plain, pastel, and pure theme lines in that order, positive polarity first", () => {
    expect(theme_option_lines).toEqual([
      ["light", "dark"],
      ["pastel_rose", "pastel_bleu"],
      ["black_on_white", "white_on_black"],
    ]);
  });
});

describe("theme_catalog — theme_ids", () => {
  it("flattens the option lines into one list", () => {
    expect(theme_ids).toEqual(["light", "dark", "pastel_rose", "pastel_bleu", "black_on_white", "white_on_black"]);
  });
});

describe("theme_catalog — resolve_theme_id", () => {
  it.each(["light", "dark", "pastel_rose", "pastel_bleu", "black_on_white", "white_on_black"] as const)(
    "answers %s for itself",
    (theme_id) => {
      expect(resolve_theme_id(theme_id)).toBe(theme_id);
    },
  );

  it('answers undefined for "darkish"', () => {
    expect(resolve_theme_id("darkish")).toBeUndefined();
  });
});
