import { describe, it, expect } from "vitest";

import { parse_activity_sections } from "@src/otis/ruse_generator_activity";

describe("ruse_generator activity — section parser", () => {
  it("splits ## headings into named, trimmed sections and ignores the preamble", () => {
    const raw = [
      "# Title",
      "",
      "Preamble before the first heading is ignored.",
      "",
      "## alpha",
      "",
      "First text.",
      "",
      "## beta",
      "Line one",
      "Line two",
      "",
    ].join("\n");
    expect(parse_activity_sections(raw)).toEqual({
      alpha: "First text.",
      beta: "Line one\nLine two",
    });
  });

  it("keeps interior blank lines and placeholders within a section", () => {
    const raw = ["## body", "One {token}.", "", "Two.", ""].join("\r\n");
    expect(parse_activity_sections(raw)).toEqual({ body: "One {token}.\n\nTwo." });
  });
});
