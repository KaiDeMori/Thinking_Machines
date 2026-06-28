import { describe, it, expect } from "vitest";

import { locale_options, resolve_locale_id } from "@src/localisation/locale";

// Built from code points so the source stays plain ASCII and each whitespace gremlin is exact.
const tab = String.fromCharCode(0x09);
const newline = String.fromCharCode(0x0a);
const carriage_return = String.fromCharCode(0x0d);
const no_break_space = String.fromCharCode(0x00a0);
const byte_order_mark = String.fromCharCode(0xfeff);
const zero_width_space = String.fromCharCode(0x200b);

// The stored language is always a spelled-out id we wrote (chosen from locale_options). Resolution
// normalises case and surrounding whitespace and matches a known id exactly; an abbreviation, a
// regional tag, or any other stored value is unrecognised and lands on the default rather than
// throwing.
describe("localisation — resolve_locale_id", () => {
  it("maps the stable spelled-out ids through", () => {
    expect(resolve_locale_id("english")).toBe("english");
    expect(resolve_locale_id("deutsch")).toBe("deutsch");
  });

  it("is case-insensitive", () => {
    expect(resolve_locale_id("ENGLISH")).toBe("english");
    expect(resolve_locale_id("Deutsch")).toBe("deutsch");
    expect(resolve_locale_id("DEUTSCH")).toBe("deutsch");
  });

  it("tolerates ASCII and Unicode whitespace around the value", () => {
    expect(resolve_locale_id("  english  ")).toBe("english");
    expect(resolve_locale_id(`${tab}${newline}DEUTSCH${carriage_return}`)).toBe("deutsch");
    expect(resolve_locale_id(`${no_break_space}english${no_break_space}`)).toBe("english");
    expect(resolve_locale_id(`${byte_order_mark}deutsch`)).toBe("deutsch");
  });

  it("offers each supported locale by its own-language name, each id resolving to itself", () => {
    expect(locale_options.map((option) => option.id)).toEqual(["english", "deutsch"]);
    expect(locale_options.find((option) => option.id === "english")?.endonym).toBe("English");
    expect(locale_options.find((option) => option.id === "deutsch")?.endonym).toBe("Deutsch");
    for (const option of locale_options) {
      expect(resolve_locale_id(option.id)).toBe(option.id);
    }
  });

  it("no longer accepts abbreviations or regional tags — they fall back to the default", () => {
    expect(resolve_locale_id("en")).toBe("english");
    expect(resolve_locale_id("de")).toBe("english");
    expect(resolve_locale_id("en-US")).toBe("english");
    expect(resolve_locale_id("de_DE")).toBe("english");
  });

  it("falls back to the default for anything unrecognised, and never throws", () => {
    expect(resolve_locale_id(null)).toBe("english");
    expect(resolve_locale_id("")).toBe("english");
    expect(resolve_locale_id("   ")).toBe("english");
    expect(resolve_locale_id("français")).toBe("english");
    expect(resolve_locale_id("日本語")).toBe("english");
    expect(resolve_locale_id("🦄")).toBe("english");
    expect(resolve_locale_id("x".repeat(1000))).toBe("english");
    // A zero-width space is not whitespace, so it is not stripped and the value never matches a
    // known id — the safe default is exactly what we want for a garbage value.
    expect(resolve_locale_id(`${zero_width_space}deutsch`)).toBe("english");
  });
});
