import MarkdownIt from "markdown-it";
import DOMPurify from "dompurify";

// One configured markdown-it for all of Otis's rendered text — the conversation replies and the
// appearance preview — so they render identically. typographer + linkify match the calm,
// well-composed feel (see planning/technology.md); HTML passthrough stays off (the default). The
// input is model output or sample copy, so it is always sanitised before it reaches the DOM.
const markdown_renderer = new MarkdownIt({ typographer: true, linkify: true });

export function render_markdown_to_safe_html(markdown_source: string): string {
  return DOMPurify.sanitize(markdown_renderer.render(markdown_source));
}
