import { describe, it, expect } from "vitest";

import { resolve_theme_id, theme_ids } from "@src/theme/theme_application";

describe("theme_application — theme_ids", () => {
  it("offers the built themes grouped by polarity, the pure variant beside its softer sibling", () => {
    expect(theme_ids).toEqual(["light", "black_on_white", "dark", "white_on_black", "pastel"]);
  });
});

describe("theme_application — resolve_theme_id", () => {
  it("accepts exactly the built theme ids", () => {
    for (const id of theme_ids) expect(resolve_theme_id(id)).toBe(id);
  });

  it("defaults to light when the theme is unset", () => {
    expect(resolve_theme_id(null)).toBe("light");
    expect(resolve_theme_id("")).toBe("light");
  });

  it("defaults to light for anything but an exact id: a label, a prefix match, a theme not yet built", () => {
    expect(resolve_theme_id("dark (negative-bias)")).toBe("light");
    expect(resolve_theme_id("darkish")).toBe("light");
    expect(resolve_theme_id("Dark")).toBe("light");
    expect(resolve_theme_id("ancient style (old paper, fonts, dialogs, etc.)")).toBe("light");
  });
});
