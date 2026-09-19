import { describe, it, expect } from "vitest";

import { locale_options, resolve_locale_id } from "@src/localisation/locale";

const tab = String.fromCharCode(0x09);
const newline = String.fromCharCode(0x0a);
const carriage_return = String.fromCharCode(0x0d);
const no_break_space = String.fromCharCode(0x00a0);
const byte_order_mark = String.fromCharCode(0xfeff);
const zero_width_space = String.fromCharCode(0x200b);

describe("localisation — resolve_locale_id", () => {
  it("maps the stable spelled-out ids through", () => {
    expect(resolve_locale_id("english")).toBe("english");
    expect(resolve_locale_id("deutsch")).toBe("deutsch");
    expect(resolve_locale_id("espanol")).toBe("espanol");
  });

  it("is case-insensitive", () => {
    expect(resolve_locale_id("ENGLISH")).toBe("english");
    expect(resolve_locale_id("Deutsch")).toBe("deutsch");
    expect(resolve_locale_id("DEUTSCH")).toBe("deutsch");
    expect(resolve_locale_id("Espanol")).toBe("espanol");
  });

  it("tolerates ASCII and Unicode whitespace around the value", () => {
    expect(resolve_locale_id("  english  ")).toBe("english");
    expect(resolve_locale_id(`${tab}${newline}DEUTSCH${carriage_return}`)).toBe("deutsch");
    expect(resolve_locale_id(`${no_break_space}english${no_break_space}`)).toBe("english");
    expect(resolve_locale_id(`${byte_order_mark}deutsch`)).toBe("deutsch");
  });

  it("offers each supported locale by its own-language name, each id resolving to itself", () => {
    expect(locale_options.map((option) => option.id)).toEqual(["english", "deutsch", "espanol"]);
    expect(locale_options.find((option) => option.id === "english")?.endonym).toBe("English");
    expect(locale_options.find((option) => option.id === "deutsch")?.endonym).toBe("Deutsch");
    expect(locale_options.find((option) => option.id === "espanol")?.endonym).toBe("Español");
    for (const option of locale_options) {
      expect(resolve_locale_id(option.id)).toBe(option.id);
    }
  });

  it("no longer accepts abbreviations or regional tags — they fall back to the default", () => {
    expect(resolve_locale_id("en")).toBe("english");
    expect(resolve_locale_id("de")).toBe("english");
    expect(resolve_locale_id("es")).toBe("english");
    expect(resolve_locale_id("en-US")).toBe("english");
    expect(resolve_locale_id("de_DE")).toBe("english");
    expect(resolve_locale_id("es-ES")).toBe("english");
  });

  it("keeps the id ASCII — the endonym spelling with ñ is not an id", () => {
    expect(resolve_locale_id("español")).toBe("english");
    expect(resolve_locale_id("Español")).toBe("english");
  });

  it("falls back to the default for anything unrecognised, and never throws", () => {
    expect(resolve_locale_id(null)).toBe("english");
    expect(resolve_locale_id("")).toBe("english");
    expect(resolve_locale_id("   ")).toBe("english");
    expect(resolve_locale_id("français")).toBe("english");
    expect(resolve_locale_id("日本語")).toBe("english");
    expect(resolve_locale_id("🦄")).toBe("english");
    expect(resolve_locale_id("x".repeat(1000))).toBe("english");
    expect(resolve_locale_id(`${zero_width_space}deutsch`)).toBe("english");
  });
});
