import {
  calm_find,
  calm_read,
  calm_replace,
  calm_toc,
  calm_write,
  compile_calm_pattern,
  find_calm_chapter,
  grep_matching_lines,
  index_calm_text,
} from "@src/otis/calm_text";

const sample = [
  "# Den",
  "",
  "A den of foxes.",
  "",
  "## Foxes",
  "",
  "Many Foxes live here (fox) and none outfox them.",
  "",
  "```",
  "# not a heading",
  "```",
  "",
  "## Steps",
  "",
  "teh quick",
  "the lazy",
  "",
  "# Attachments",
  "",
  "## Steps",
  "",
  "one step",
].join("\n");

describe("Calm text", () => {
  test("The toc lists every chapter with its number, its heading and its weight, and a heading inside a code fence is not a chapter.", () => {
    expect(calm_toc(index_calm_text(sample), null).split("\n")).toEqual([
      "@1   # Den (29 words)",
      "@2     ## Foxes (17 words)",
      "@3     ## Steps (6 words)",
      "@4   # Attachments (6 words)",
      "@5     ## Steps (4 words)",
    ]);
  });

  test("A title path needs only as many parents as it takes, and a path that fits two chapters is refused with both.", () => {
    const index = index_calm_text(sample);
    const by_parent = find_calm_chapter(index, ["Attachments", "Steps"]);
    const ambiguous = find_calm_chapter(index, ["Steps"]);
    expect({
      found: by_parent.kind === "found" ? by_parent.chapter.number : null,
      refused: ambiguous.kind === "refused" ? ambiguous.text : null,
    }).toEqual({
      found: 5,
      refused: "'Steps' fits 2 chapters: @3 Den > Steps, @5 Attachments > Steps. Name more of the path, or use the @number.",
    });
  });

  test("A chapter reads from its heading to the next heading of the same or a higher level, subchapters included.", () => {
    const index = index_calm_text(sample);
    const den = find_calm_chapter(index, ["@1"]);
    if (den.kind !== "found") throw new Error(den.text);
    expect(calm_read(index, den.chapter).split("\n")).toEqual(sample.split("\n").slice(0, 16));
  });

  test("find takes words that start with the word, in any case, with five words around a hit, and leaves a word that contains it alone.", () => {
    expect(calm_find(index_calm_text(sample), "fox", null)).toBe(
      [
        "@1  Den: A den of foxes.",
        "@2  Den > Foxes: ## Foxes",
        "@2  Den > Foxes: Many Foxes live here (fox) and none",
      ].join("\n"),
    );
  });

  test("replace changes the one line that holds the old text, and write changes only the chapter's lines.", () => {
    const index = index_calm_text(sample);
    const steps = find_calm_chapter(index, ["Den", "Steps"]);
    if (steps.kind !== "found") throw new Error(steps.text);
    const replaced = calm_replace(index, steps.chapter, "teh quick", "the quick");
    const written = calm_write(index, steps.chapter, "## Steps\n\nonly one line");
    expect({
      replaced: replaced.kind === "changed" ? replaced.result : replaced.text,
      replaced_line: replaced.kind === "changed" ? replaced.text.split("\n")[14] : null,
      written: written.kind === "changed" ? written.result : written.text,
      written_tail: written.kind === "changed" ? written.text.split("\n").slice(12) : null,
    }).toEqual({
      replaced: "Den > Steps: replaced on line 15.",
      replaced_line: "the quick",
      written: "Den > Steps: 5 lines became 3 lines.",
      written_tail: ["## Steps", "", "only one line", "", "# Attachments", "", "## Steps", "", "one step"],
    });
  });

  test("grep counts matching lines of a text, case-insensitively unless asked otherwise.", () => {
    const pattern = compile_calm_pattern("foxes|steps", false);
    if ("error" in pattern) throw new Error(pattern.error);
    expect(grep_matching_lines(index_calm_text(sample).lines, pattern)).toEqual([3, 5, 7, 13, 20]);
  });
});
