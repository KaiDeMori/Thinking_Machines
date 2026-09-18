import type { MarkdownIt, StateInline, Token } from "markdown-it";

const token_type = "math_display_within_paragraph";

// The tokeniser's `$$` and `\[` rules are block rules that fire only at the start of a line, and its inline `$` rule reads a `$$` pair as two literal dollars, so a display formula written mid-sentence would show as source text. These inline rules claim such a pair ahead of the escape rule, before either of those rules sees it.
export function display_math_within_paragraph(
  markdown_renderer: MarkdownIt,
  render_display_formula: (content: string) => string,
): void {
  markdown_renderer.inline.ruler.before("escape", "math_display_bracket_within_paragraph", delimited_display_rule("\\[", "\\]"));
  markdown_renderer.inline.ruler.before("escape", "math_display_dollar_within_paragraph", delimited_display_rule("$$", "$$"));
  markdown_renderer.renderer.rules[token_type] = (tokens: Token[], index: number) =>
    render_display_formula(tokens[index]?.content ?? "");
}

function delimited_display_rule(opening: string, closing: string): (state: StateInline, silent: boolean) => boolean {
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
