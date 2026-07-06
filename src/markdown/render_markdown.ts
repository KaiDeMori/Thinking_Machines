import "../styles/otis_reply.css";
import MarkdownIt from "markdown-it";
import DOMPurify from "dompurify";

const markdown_renderer = new MarkdownIt({ typographer: true, linkify: true });

export function render_markdown_to_safe_html(markdown_source: string): string {
  return DOMPurify.sanitize(markdown_renderer.render(markdown_source));
}
