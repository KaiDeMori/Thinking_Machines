import { describe, it, expect } from "vitest";

import { cap_text, capped_length_note } from "@src/conversation_history/capped_text";

describe("capped_text — cap_text", () => {
  it("returns a text no longer than the cap whole, trimmed", () => {
    expect(cap_text("  short  ", 5)).toEqual({ kind: "whole", text: "short" });
  });

  it("cuts a longer text at exactly the cap and keeps its trimmed length", () => {
    expect(cap_text("  one two three  ", 4)).toEqual({ kind: "capped", head: "one ", stored_length: 13 });
  });

  it("leaves every text whole when the cap is null", () => {
    expect(cap_text("x".repeat(5000), null)).toEqual({ kind: "whole", text: "x".repeat(5000) });
  });
});

describe("capped_text — capped_length_note", () => {
  it("names the shown and the stored length", () => {
    expect(capped_length_note({ kind: "capped", head: "12345", stored_length: 12 })).toBe("first 5 of 12 characters");
  });
});
