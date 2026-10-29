import { parse_calm_line } from "@src/otis/calm_line";

describe("Calm line", () => {
  test("Words split on spaces, a quoted word keeps its spaces, and an escaped quote stays in the word.", () => {
    expect(parse_calm_line('read "notebook/Listening to radio" Attachments Steps').words).toEqual([
      "read",
      "notebook/Listening to radio",
      "Attachments",
      "Steps",
    ]);
    expect(parse_calm_line('find manual "Grandma\'s \\"letter\\""').words).toEqual(["find", "manual", 'Grandma\'s "letter"']);
  });

  test("What follows the first line break is the rest, whole, and an empty quoted word is a word.", () => {
    const parsed = parse_calm_line('write notebook/Listening Steps\n## Steps\n\nonly one line\n');
    expect({ words: parsed.words, rest: parsed.rest }).toEqual({
      words: ["write", "notebook/Listening", "Steps"],
      rest: "## Steps\n\nonly one line\n",
    });
    expect(parse_calm_line('replace person Languages "and Italian" ""').words).toEqual([
      "replace",
      "person",
      "Languages",
      "and Italian",
      "",
    ]);
  });
});
