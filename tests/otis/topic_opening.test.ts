import { describe, it, expect } from "vitest";

import { render_topic_opening } from "@src/otis/topic_opening";

describe("render_topic_opening", () => {
  it("returns a user message carrying the <topic_label> section with the placeholder body", () => {
    expect(render_topic_opening()).toEqual({
      role: "user",
      content: "<topic_label>\n\n(no topic label yet)\n\n</topic_label>",
    });
  });

  it("is stable across calls — no randomness, no timestamp", () => {
    expect(render_topic_opening()).toEqual(render_topic_opening());
  });
});
