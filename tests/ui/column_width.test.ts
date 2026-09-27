import { describe, it, expect, beforeEach, afterEach } from "vitest";

import { column_width_applies_to, toggle_wide_column } from "@src/ui/column_width";

describe("column_width — column_width_applies_to", () => {
  it('answers true for { name: "conversation_start" }', () => {
    expect(column_width_applies_to({ name: "conversation_start" })).toBe(true);
  });

  it('answers true for { name: "conversation" }', () => {
    expect(column_width_applies_to({ name: "conversation" })).toBe(true);
  });

  it('answers false for { name: "home" }', () => {
    expect(column_width_applies_to({ name: "home" })).toBe(false);
  });
});

describe("column_width — toggle_wide_column", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    delete document.documentElement.dataset.wideColumn;
  });

  it("with the entry absent, toggling on the conversation route returns true, stores it, and marks the root", () => {
    const result = toggle_wide_column({ name: "conversation" });
    expect(result).toBe(true);
    expect(window.localStorage.getItem("otis_dio_wide_column")).toBe("true");
    expect(document.documentElement.dataset.wideColumn).toBe("");
  });
});
