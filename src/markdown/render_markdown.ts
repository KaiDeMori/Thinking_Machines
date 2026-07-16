import "../styles/otis_reply.css";
import MarkdownIt from "markdown-it";
import DOMPurify from "dompurify";

const markdown_renderer = new MarkdownIt({ typographer: true, linkify: true });

DOMPurify.addHook("afterSanitizeAttributes", (node) => {
  if (node.tagName === "A" && node.hasAttribute("href")) {
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noopener noreferrer");
  }
});

export function render_markdown_to_safe_html(markdown_source: string): string {
  return DOMPurify.sanitize(markdown_renderer.render(markdown_source));
}
