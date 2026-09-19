import { describe, it, expect } from "vitest";

import { render_conversation_opening } from "@src/otis/conversation_opening";

describe("render_conversation_opening", () => {
  it("returns a user message carrying the <topic_label> section with the placeholder body", () => {
    expect(render_conversation_opening()).toEqual({
      role: "user",
      content: "<topic_label>\n\n(no topic label yet)\n\n</topic_label>",
    });
  });

  it("is stable across calls — no randomness, no timestamp", () => {
    expect(render_conversation_opening()).toEqual(render_conversation_opening());
  });
});
