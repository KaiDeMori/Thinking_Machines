import type MarkdownIt from "markdown-it";
import type { RuleBlock } from "markdown-it/lib/parser_block.mjs";
import type { RuleInline } from "markdown-it/lib/parser_inline.mjs";
import paragraph from "markdown-it/lib/rules_block/paragraph.mjs";

const token_type = "math_display_within_paragraph";

// The tokeniser's `$$` and `\[` rules are block rules that fire only at the start of a line, and its inline `$` rule reads a `$$` pair as two literal dollars, so a display formula written mid-sentence would show as source text. These inline rules claim such a pair ahead of the escape rule, before either of those rules sees it. The block rule guards the one shape the tokeniser mishandles: a line opening with a closed `$$…$$` pair and text after it, which its block rule would swallow to the end of the paragraph as an unclosed display block.
export function display_math_within_paragraph(
  markdown_renderer: MarkdownIt,
  render_display_formula: (content: string) => string,
): void {
  markdown_renderer.block.ruler.before("math_block_dollar", "paragraph_opening_with_display_pair", paragraph_opening_with_display_pair_rule);
  markdown_renderer.inline.ruler.before("escape", "math_display_bracket_within_paragraph", delimited_display_rule("\\[", "\\]"));
  markdown_renderer.inline.ruler.before("escape", "math_display_dollar_within_paragraph", delimited_display_rule("$$", "$$"));
  markdown_renderer.renderer.rules[token_type] = (tokens, index) => render_display_formula(tokens[index]?.content ?? "");
}

const paragraph_opening_with_display_pair_rule: RuleBlock = (state, start_line, end_line, silent) => {
  if (silent) return false;
  const line_start = (state.bMarks[start_line] ?? 0) + (state.tShift[start_line] ?? 0);
  const line = state.src.slice(line_start, state.eMarks[start_line]);
  if (!line.startsWith("$$")) return false;
  const closing = line.indexOf("$$", 2);
  if (closing === -1 || line.slice(closing + 2).trim() === "") return false;
  return paragraph(state, start_line, end_line, false);
};

function delimited_display_rule(opening: string, closing: string): RuleInline {
  return (state, silent) => {
    const source = state.src;
    const start = state.pos;
    if (!source.startsWith(opening, start)) return false;
    const content_start = start + opening.length;
    const content_end = source.indexOf(closing, content_start);
    if (content_end <= content_start) return false;
    if (!silent) {
      const token = state.push(token_type, "math", 0);
      token.content = source.slice(content_start, content_end);
      token.markup = opening;
    }
    state.pos = content_end + closing.length;
    return true;
  };
}
