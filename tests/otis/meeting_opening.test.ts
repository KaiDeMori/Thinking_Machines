import { describe, it, expect } from "vitest";

import { render_meeting_opening } from "@src/otis/meeting_opening";

const strings = {
  sit_down_message: "(I sit down on the rock beside you.)",
  otis_opening_paragraphs: ["Hello — I'm glad you sat down.", "And you — who are you?"],
};

describe("render_meeting_opening", () => {
  it("returns the stage direction as a user message and the fixed greeting as the assistant message that follows", () => {
    expect(render_meeting_opening(strings)).toEqual([
      { role: "user", content: "(I sit down on the rock beside you.)" },
      { role: "assistant", content: "Hello — I'm glad you sat down.\n\nAnd you — who are you?" },
    ]);
  });

  it("is stable across calls — no randomness, no timestamp", () => {
    expect(render_meeting_opening(strings)).toEqual(render_meeting_opening(strings));
  });
});
