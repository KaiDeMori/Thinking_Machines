import { parse_markdown_tokens, type Markdown_token } from "../markdown/render_markdown";

// Pictographs with their modifiers, and the zero width joiner, the emoji variation selector and the keycap mark named by code point, so a sequence goes as a whole and leaves no stray mark behind.
const emoji_pattern = new RegExp(
  "[\\p{Extended_Pictographic}\\p{Emoji_Modifier}\\p{Regional_Indicator}" +
    String.fromCodePoint(0x200d, 0xfe0f, 0x20e3) +
    "]",
  "gu",
);

/**
 * The spoken text of a reply, from the renderer's own token stream. Paragraphs, headings, list items and
 * blockquotes are spoken, a link as its text alone, inline code as its text; code blocks, formulas, tables
 * and images are skipped, and emoji are removed. Each spoken block is one line, the blocks joined by a blank
 * line, so the speech pieces can be cut at the same boundaries the reader sees.
 */
export function spoken_text_of(markdown_source: string): string {
  const blocks: string[] = [];
  let table_depth = 0;
  for (const token of parse_markdown_tokens(markdown_source)) {
    if (token.type === "table_open") table_depth += 1;
    if (token.type === "table_close") table_depth -= 1;
    if (table_depth > 0 || token.type !== "inline") continue;
    const block = tidy(spoken_inline(token.children ?? []));
    if (block !== "") blocks.push(block);
  }
  return blocks.join("\n\n");
}

// Link and emphasis markers carry no text of their own; the words between them arrive as text children. An image, a formula and inline HTML are whole tokens with nothing to speak.
function spoken_inline(children: readonly Markdown_token[]): string {
  let text = "";
  for (const child of children) {
    switch (child.type) {
      case "text":
      case "code_inline":
        text += child.content;
        break;
      case "softbreak":
      case "hardbreak":
        text += " ";
        break;
      default:
        break;
    }
  }
  return text;
}

function tidy(text: string): string {
  return text.replace(emoji_pattern, "").replace(/\s+/g, " ").trim();
}
