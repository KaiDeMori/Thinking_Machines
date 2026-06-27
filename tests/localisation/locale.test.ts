import { describe, it, expect } from "vitest";

import { resolve_locale_id } from "@src/localisation/locale";

// Onboarding stores a stable id now, but older records hold the display labels, and a regional
// tag should resolve too — so resolution accepts all three and defaults safely otherwise.
describe("localisation — resolve_locale_id", () => {
  it("maps the stable ids through", () => {
    expect(resolve_locale_id("en")).toBe("en");
    expect(resolve_locale_id("de")).toBe("de");
  });

  it("accepts the legacy onboarding labels", () => {
    expect(resolve_locale_id("english")).toBe("en");
    expect(resolve_locale_id("deutsch")).toBe("de");
  });

  it("accepts regional tags", () => {
    expect(resolve_locale_id("en-US")).toBe("en");
    expect(resolve_locale_id("de-DE")).toBe("de");
  });

  it("defaults to en when unset or unrecognised", () => {
    expect(resolve_locale_id(null)).toBe("en");
    expect(resolve_locale_id("")).toBe("en");
    expect(resolve_locale_id("français")).toBe("en");
  });
});
