import { describe, it, expect } from "vitest";

import {
  code_font_options,
  default_reading_font_id,
  default_size_id,
  is_named_font_available,
  reading_font_category,
  reading_font_options,
  resolve_code_font_css,
  resolve_reading_font_css,
  resolve_size_percent,
  size_steps,
} from "@src/fonts/font_catalog";

describe("fonts — catalog resolvers", () => {
  it("resolves a known reading font, and falls back to the default otherwise", () => {
    expect(resolve_reading_font_css("atkinson")).toContain("Atkinson Hyperlegible");
    const fallback = resolve_reading_font_css(default_reading_font_id);
    expect(resolve_reading_font_css(null)).toBe(fallback);
    expect(resolve_reading_font_css("does_not_exist")).toBe(fallback);
  });

  it("maps a reading font to its category, defaulting to sans", () => {
    expect(reading_font_category("dejavu_serif")).toBe("serif");
    expect(reading_font_category("fira_code")).toBe("legibility");
    expect(reading_font_category(null)).toBe("sans");
  });

  it("resolves the code font, falling back to the default", () => {
    expect(resolve_code_font_css("fira_code")).toContain("Fira Code");
    expect(resolve_code_font_css(null)).toBe(resolve_code_font_css("mono_default"));
  });

  it("resolves size steps to a root percentage, defaulting to 100", () => {
    expect(resolve_size_percent("small")).toBe(90);
    expect(resolve_size_percent("jumbo")).toBe(150);
    expect(resolve_size_percent(null)).toBe(100);
    expect(resolve_size_percent("bogus")).toBe(100);
    expect(resolve_size_percent(default_size_id)).toBe(100);
  });

  it("offers exactly the four named size steps in order", () => {
    expect(size_steps.map((step) => step.id)).toEqual(["small", "medium", "large", "jumbo"]);
  });

  it("every reading and code font ends in a generic family, so an uninstalled font falls back safely", () => {
    const generics = ["serif", "sans-serif", "monospace"];
    for (const option of [...reading_font_options, ...code_font_options]) {
      expect(generics.some((generic) => option.css_font_family.trim().endsWith(generic))).toBe(true);
    }
  });

  it("availability check never throws and is false where canvas measurement is unavailable", () => {
    expect(is_named_font_available("Definitely Not A Real Font 12345")).toBe(false);
  });
});
