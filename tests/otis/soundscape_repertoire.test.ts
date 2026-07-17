import { describe, it, expect } from "vitest";

import { assemble_repertoire, soundscape_repertoire } from "@src/otis/soundscape_repertoire";

describe("assemble_repertoire", () => {
  it("sorts by key and joins trimmed bodies with a blank line", () => {
    const files = { "b.md": "# B\n", "a.md": "# A\n" };
    expect(assemble_repertoire(files)).toBe("# A\n\n# B");
  });
});

describe("soundscape_repertoire — the real, glob-assembled export", () => {
  it("is a non-empty string", () => {
    expect(soundscape_repertoire.length).toBeGreaterThan(0);
  });

  it("has exactly one source heading per repertoire file", () => {
    // This count is the manual guard on repertoire discovery — update it whenever a file is
    // added to or removed from otis/soundscapes/repertoire/.
    const heading_count = (soundscape_repertoire.match(/^# /gm) ?? []).length;
    expect(heading_count).toBe(6);
  });

  it("carries the SomaFM and named-recordings sources", () => {
    expect(soundscape_repertoire).toContain("# SomaFM — somafm.com");
    expect(soundscape_repertoire).toContain("# Named recordings");
  });
});
