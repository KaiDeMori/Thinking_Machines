import { describe, it, expect, beforeEach } from "vitest";

import { current_UI_strings } from "@src/localisation/current_UI_strings";
import { UI_strings_deutsch } from "@src/localisation/UI_strings_deutsch";
import { UI_strings_english } from "@src/localisation/UI_strings_english";

describe("current_UI_strings", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("with the language entry absent, answers UI_strings_english", () => {
    expect(current_UI_strings()).toBe(UI_strings_english);
  });

  it('with the language entry holding "klingon", answers UI_strings_english', () => {
    window.localStorage.setItem("otis_dio_language", "klingon");
    expect(current_UI_strings()).toBe(UI_strings_english);
  });

  it('with the language entry holding "deutsch", answers UI_strings_deutsch', () => {
    window.localStorage.setItem("otis_dio_language", "deutsch");
    expect(current_UI_strings()).toBe(UI_strings_deutsch);
  });
});
