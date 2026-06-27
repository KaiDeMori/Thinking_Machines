import { describe, it, expect } from "vitest";

import { language_hint_for_locale } from "@src/localisation/language_hint";

describe("localisation — language_hint_for_locale", () => {
  it("names each supported language in English, the instruction language", () => {
    expect(language_hint_for_locale("en")).toBe("English");
    expect(language_hint_for_locale("de")).toBe("German");
  });
});
