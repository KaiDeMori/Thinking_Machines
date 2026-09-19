import MarkdownIt from "markdown-it";
import anchor from "markdown-it-anchor";

export interface Rendered_manual {
  readonly title: string;
  readonly body_html: string;
}

// The manual is authored in this repository, so its markdown is trusted and needs no sanitising; the typographer matches the app's own rendering of prose. The level-one heading is the document title and receives no anchor.
const markdown_renderer = new MarkdownIt({ html: true, typographer: true }).use(anchor, { level: [2, 3, 4, 5, 6] });

export function render_manual_markdown(markdown_source: string): Rendered_manual {
  const tokens = markdown_renderer.parse(markdown_source, {});
  const title_heading_index = tokens.findIndex((token) => token.type === "heading_open" && token.tag === "h1");
  const title = title_heading_index === -1 ? "" : (tokens[title_heading_index + 1]?.content ?? "");
  return { title, body_html: markdown_renderer.renderer.render(tokens, markdown_renderer.options, {}) };
}
