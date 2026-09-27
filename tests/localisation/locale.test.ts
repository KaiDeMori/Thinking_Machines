import { describe, it, expect } from "vitest";

import { default_locale_id, locale_options, resolve_locale_id } from "@src/localisation/locale";

describe("locale — locale_options", () => {
  it("offers English, Deutsch, and Español, each with its id and endonym", () => {
    expect(locale_options).toEqual([
      { id: "english", endonym: "English" },
      { id: "deutsch", endonym: "Deutsch" },
      { id: "espanol", endonym: "Español" },
    ]);
  });
});

describe("locale — default_locale_id", () => {
  it('is "english"', () => {
    expect(default_locale_id).toBe("english");
  });
});

describe("locale — resolve_locale_id", () => {
  it('trims and lowercases before matching, so "  DEUTSCH  " answers "deutsch"', () => {
    expect(resolve_locale_id("  DEUTSCH  ")).toBe("deutsch");
  });

  it('answers undefined for "en", which names no offered locale', () => {
    expect(resolve_locale_id("en")).toBeUndefined();
  });
});
