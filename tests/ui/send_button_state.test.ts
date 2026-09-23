import { describe, it, expect } from "vitest";

import { send_button_disabled } from "@src/ui/send_button_state";

describe("send_button_disabled", () => {
  it('returns true for an empty textarea_value when not busy', () => {
    expect(send_button_disabled("", false)).toBe(true);
  });

  it("returns true for a whitespace-only textarea_value when not busy", () => {
    expect(send_button_disabled(" \n\t ", false)).toBe(true);
  });

  it("returns false for a non-empty textarea_value when not busy", () => {
    expect(send_button_disabled("hello", false)).toBe(false);
  });

  it("returns false for a non-empty textarea_value surrounded by whitespace, when not busy", () => {
    expect(send_button_disabled("  hello  ", false)).toBe(false);
  });

  it("returns true for a non-empty textarea_value when busy", () => {
    expect(send_button_disabled("hello", true)).toBe(true);
  });
});
