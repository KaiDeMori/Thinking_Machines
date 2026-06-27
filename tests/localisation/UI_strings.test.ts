import { describe, it, expect } from "vitest";

import { UI_strings_for_locale } from "@src/localisation/current_UI_strings";

const locales = ["en", "de"] as const;

type Shape = { [key: string]: "string" | "function" | Shape };

// The `satisfies UI_strings` declaration already guarantees each catalog covers every key; this
// reduces a catalog to the kind (string vs function) of each leaf so the two can be compared,
// catching any locale that fills a key with the wrong shape of value.
function shape_of(value: object): Shape {
  const result: Shape = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string") result[key] = "string";
    else if (typeof entry === "function") result[key] = "function";
    else if (entry && typeof entry === "object") result[key] = shape_of(entry);
    else throw new Error(`Unexpected catalog entry at "${key}"`);
  }
  return result;
}

describe("localisation — UI string catalogs", () => {
  it("English and German share an identical shape", () => {
    expect(shape_of(UI_strings_for_locale("de"))).toEqual(shape_of(UI_strings_for_locale("en")));
  });

  it("interpolates the given title into the shelf entry in every locale", () => {
    const created_at = new Date("2026-01-03T12:00:00Z");
    for (const locale of locales) {
      const entry = UI_strings_for_locale(locale).home.shelf_entry("Tides", created_at);
      expect(entry).toContain("Tides");
      expect(entry.length).toBeGreaterThan("Tides".length);
    }
  });
});
