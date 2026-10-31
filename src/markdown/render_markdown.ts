import "katex/dist/katex.min.css";
import "../styles/otis_reply.css";
import MarkdownIt from "markdown-it";
import { tex } from "@mdit/plugin-tex";
import katex from "katex";
import DOMPurify from "dompurify";
import { display_math_within_paragraph } from "./display_math_within_paragraph";

// HTML in the reply passes through the markdown renderer so an inline tag the model writes (a line break, a subscript) renders as intended; DOMPurify below is the security boundary that makes this safe.
const markdown_renderer = new MarkdownIt({ html: true, typographer: true, linkify: true });

// A string becomes a link only when it starts with an explicit http or https scheme: a guessed link on ordinary text is a visible defect, a missed link costs nothing. The fuzzy email detection and the remaining schemas are the guesses.
markdown_renderer.linkify.set({ fuzzyEmail: false }).add("ftp:", null).add("mailto:", null).add("//", null);

// A malformed formula renders as its source text instead of failing the whole reply. HTML-only output leaves out KaTeX's MathML accessibility branch, whose wrappers DOMPurify strips anyway; it returns together with the app's accessibility work.
function render_formula(content: string, display_mode: boolean): string {
  return katex.renderToString(content, { displayMode: display_mode, output: "html", throwOnError: false });
}

// A formula becomes its own token before the inline rules run, so nothing inside it is read as emphasis or an escape.
markdown_renderer.use(tex, { delimiters: "all", render: render_formula });
markdown_renderer.use(display_math_within_paragraph, (content: string) => render_formula(content, true));

DOMPurify.addHook("afterSanitizeAttributes", (node) => {
  if (node.tagName === "A" && node.hasAttribute("href")) {
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noopener noreferrer");
  }
});

export function render_markdown_to_safe_html(markdown_source: string): string {
  return DOMPurify.sanitize(markdown_renderer.render(markdown_source));
}

export type Markdown_token = ReturnType<InstanceType<typeof MarkdownIt>["parse"]>[number];

// The token stream of the one renderer configuration, for the spoken text: the screen and the speech read the same parse, and the sanitiser above stays the security boundary for HTML alone.
export function parse_markdown_tokens(markdown_source: string): Markdown_token[] {
  return markdown_renderer.parse(markdown_source, {});
}
