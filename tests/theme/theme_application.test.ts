import { describe, it, expect } from "vitest";

import { resolve_theme_id } from "@src/theme/theme_application";

// The onboarding records the theme as its full display label (locked copy); resolution maps
// those labels to stable ids and defaults safely for anything unrecognised or unset.
describe("theme_application — resolve_theme_id", () => {
  it("maps the locked onboarding labels to ids", () => {
    expect(resolve_theme_id("light (positive-bias)")).toBe("light");
    expect(resolve_theme_id("dark (positive-bias)")).toBe("dark");
    expect(resolve_theme_id("pastel (cute-bias 😊)")).toBe("pastel");
  });

  it("defaults to light when the theme is unset", () => {
    expect(resolve_theme_id(null)).toBe("light");
    expect(resolve_theme_id("")).toBe("light");
  });

  it("defaults to light for an unrecognised theme (e.g. ancient, not yet built)", () => {
    expect(resolve_theme_id("ancient style (old paper, fonts, dialogs, etc.)")).toBe("light");
  });
});
