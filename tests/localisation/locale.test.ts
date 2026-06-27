import { describe, it, expect } from "vitest";

import { locale_options, resolve_locale_id } from "@src/localisation/locale";

// Built from code points so the source stays plain ASCII and each whitespace gremlin is exact.
const tab = String.fromCharCode(0x09);
const newline = String.fromCharCode(0x0a);
const carriage_return = String.fromCharCode(0x0d);
const no_break_space = String.fromCharCode(0x00a0);
const byte_order_mark = String.fromCharCode(0xfeff);
const zero_width_space = String.fromCharCode(0x200b);

// Onboarding stores a stable id now, but older records hold the display labels, regional tags
// arrive too, and the stored value may be anything at all — so resolution normalises, matches on
// prefix, and always lands on a real locale rather than throwing.
describe("localisation — resolve_locale_id", () => {
  it("maps the stable ids through", () => {
    expect(resolve_locale_id("en")).toBe("en");
    expect(resolve_locale_id("de")).toBe("de");
  });

  it("accepts the legacy onboarding labels", () => {
    expect(resolve_locale_id("english")).toBe("en");
    expect(resolve_locale_id("deutsch")).toBe("de");
  });

  it("accepts regional tags with either separator", () => {
    expect(resolve_locale_id("en-US")).toBe("en");
    expect(resolve_locale_id("de-DE")).toBe("de");
    expect(resolve_locale_id("de_DE")).toBe("de");
  });

  it("is case-insensitive", () => {
    expect(resolve_locale_id("EN")).toBe("en");
    expect(resolve_locale_id("De")).toBe("de");
    expect(resolve_locale_id("DEUTSCH")).toBe("de");
  });

  it("tolerates ASCII and Unicode whitespace around the value", () => {
    expect(resolve_locale_id("  en  ")).toBe("en");
    expect(resolve_locale_id(`${tab}${newline}DEUTSCH${carriage_return}`)).toBe("de");
    expect(resolve_locale_id(`${no_break_space}en${no_break_space}`)).toBe("en");
    expect(resolve_locale_id(`${byte_order_mark}de`)).toBe("de");
  });

  it("offers each supported locale by its own-language name, each id resolving to itself", () => {
    expect(locale_options.map((option) => option.id)).toEqual(["en", "de"]);
    expect(locale_options.find((option) => option.id === "en")?.endonym).toBe("English");
    expect(locale_options.find((option) => option.id === "de")?.endonym).toBe("Deutsch");
    for (const option of locale_options) {
      expect(resolve_locale_id(option.id)).toBe(option.id);
    }
  });

  it("falls back to en for anything unrecognised, and never throws", () => {
    expect(resolve_locale_id(null)).toBe("en");
    expect(resolve_locale_id("")).toBe("en");
    expect(resolve_locale_id("   ")).toBe("en");
    expect(resolve_locale_id("français")).toBe("en");
    expect(resolve_locale_id("日本語")).toBe("en");
    expect(resolve_locale_id("🦄")).toBe("en");
    expect(resolve_locale_id("x".repeat(1000))).toBe("en");
    // A zero-width space is not whitespace, so it is not stripped and no prefix matches — the
    // safe default is exactly what we want for a garbage value.
    expect(resolve_locale_id(`${zero_width_space}de`)).toBe("en");
  });
});
