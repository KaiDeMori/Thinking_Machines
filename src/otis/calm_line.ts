export interface Calm_line {
  words: string[];
  rest: string;
}

/**
 * Splits a calm tool's line the way a shell would: words separated by spaces, a word in double
 * quotes kept whole with its spaces, and a backslash before a quote inside it. What follows the
 * first line break is not split and comes back as the rest, the way a heredoc follows a command.
 */
export function parse_calm_line(line: string): Calm_line {
  const line_break = line.search(/\r?\n/);
  const first_line = line_break === -1 ? line : line.slice(0, line_break);
  const rest = line_break === -1 ? "" : line.slice(line_break).replace(/^\r?\n/, "");
  const words: string[] = [];
  let word = "";
  let in_word = false;
  let quoted = false;
  for (let index = 0; index < first_line.length; index += 1) {
    const character = first_line[index]!;
    if (quoted) {
      if (character === "\\" && first_line[index + 1] === '"') {
        word += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        word += character;
      }
      continue;
    }
    if (character === '"') {
      quoted = true;
      in_word = true;
      continue;
    }
    if (character === " " || character === "\t") {
      if (in_word) words.push(word);
      word = "";
      in_word = false;
      continue;
    }
    word += character;
    in_word = true;
  }
  if (in_word) words.push(word);
  return { words, rest };
}
