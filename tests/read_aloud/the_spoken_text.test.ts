import { halve_piece } from "@src/read_aloud/speech_pieces";
import { spoken_text_of } from "@src/read_aloud/spoken_text";

describe("The spoken text", () => {
  test("Paragraphs, headings, list items and blockquotes are spoken as one block each, a link as its text without the address, inline code as its text, emphasis as its words, and the blocks are joined by a blank line", () => {
    const reply = [
      "# A heading",
      "",
      "A paragraph with *emphasis*, **strength**, `inline code` and a [link](https://example.org/path).",
      "",
      "- first item",
      "- second item",
      "",
      "1. one",
      "2. two",
      "",
      "> a quoted line",
      "> continued here",
    ].join("\n");

    expect(spoken_text_of(reply)).toBe(
      [
        "A heading",
        "A paragraph with emphasis, strength, inline code and a link.",
        "first item",
        "second item",
        "one",
        "two",
        "a quoted line continued here",
      ].join("\n\n"),
    );
  });

  test("Code blocks, formulas, tables and images are skipped, and emoji are removed with their modifiers and joiners", () => {
    const reply = [
      "Before the code.",
      "",
      "```ts",
      "const skipped = true;",
      "```",
      "",
      "Inline $x^2$ formula and a block:",
      "",
      "$$",
      "\\int_0^1 x\\,dx",
      "$$",
      "",
      "| head | cell |",
      "| --- | --- |",
      "| a | b |",
      "",
      "![an image](https://example.org/image.png)",
      "",
      "Well done 👍🏽, and 👨‍👩‍👧 too 🎉!",
    ].join("\n");

    expect(spoken_text_of(reply)).toBe(
      ["Before the code.", "Inline formula and a block:", "Well done , and too !"].join("\n\n"),
    );
  });

  test("An empty reply and a reply of skipped content alone give an empty spoken text", () => {
    expect({
      empty: spoken_text_of(""),
      only_skipped: spoken_text_of("```\ncode\n```\n\n$$\nx\n$$\n\n![alt](https://example.org/a.png)"),
    }).toEqual({ empty: "", only_skipped: "" });
  });
});

describe("The speech pieces", () => {
  test("`halve_piece` cuts at the paragraph boundary nearest the middle, else at the sentence end nearest the middle, else at the whitespace nearest the middle, each half trimmed", () => {
    const paragraphs = "First paragraph.\n\nSecond paragraph that is longer.\n\nThird.";
    const sentences = "One sentence here. A second one follows! Is there a third? Yes.";
    const words = "alpha beta gamma delta epsilon";

    expect({
      paragraphs: halve_piece(paragraphs),
      sentences: halve_piece(sentences),
      words: halve_piece(words),
    }).toEqual({
      paragraphs: ["First paragraph.", "Second paragraph that is longer.\n\nThird."],
      sentences: ["One sentence here. A second one follows!", "Is there a third? Yes."],
      words: ["alpha beta gamma", "delta epsilon"],
    });
  });

  test("`halve_piece` never cuts inside a word: a piece without whitespace cannot be halved, and a decimal point is not a sentence end", () => {
    expect({
      one_word: halve_piece("Supercalifragilistic"),
      decimal: halve_piece("Pi is 3.14159 and e is 2.71828"),
    }).toEqual({
      one_word: null,
      decimal: ["Pi is 3.14159", "and e is 2.71828"],
    });
  });
});
