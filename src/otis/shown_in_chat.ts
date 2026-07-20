const shown_in_chat_open = "<shown_in_chat>";
const shown_in_chat_close = "</shown_in_chat>";

// A marker embedded in wrapped content becomes a code-quoted, entity-escaped reference — still
// legible as the marker, but no longer the literal tag, so it can never be taken for a real span
// boundary. Entity-escaping the angle brackets (not just code-quoting) is what removes the literal
// tag string entirely, even from inside backticks.
const escaped_open = "`&lt;shown_in_chat&gt;`";
const escaped_close = "`&lt;/shown_in_chat&gt;`";
const code_quoted_open = "`" + shown_in_chat_open + "`";
const code_quoted_close = "`" + shown_in_chat_close + "`";

/**
 * Escapes any shown_in_chat marker embedded in the content, so the only real tags in a wrapped
 * block are the pair the helper adds. The already-code-quoted forms are escaped before the bare
 * forms, so escaping a bare marker never wraps a second pair of backticks around ticks the content
 * already carried. Escaping inserts separating characters rather than pulling neighbours together,
 * so it cannot splice a fresh literal marker out of the surrounding text — one pass suffices.
 */
function escape_embedded_markers(content: string): string {
  return content
    .split(code_quoted_open).join(escaped_open)
    .split(code_quoted_close).join(escaped_close)
    .split(shown_in_chat_open).join(escaped_open)
    .split(shown_in_chat_close).join(escaped_close);
}

/**
 * Wraps content in the one reserved <shown_in_chat> span — the exclusive producer of the marker
 * (otis/chat_legend.md, string_templating.md § Reserved markers). The tags are only ever produced
 * here, never hand-written and never parsed back out of text.
 *
 * The markers sit on their own lines so the span boundary reads unambiguously and can't fuse onto
 * neighbouring prose. Content may be model-generated (e.g. the ruse's faulty_statement), so any
 * marker it already contains is escaped rather than trusted.
 */
export function wrap_shown_in_chat(content: string): string {
  return `${shown_in_chat_open}\n${escape_embedded_markers(content)}\n${shown_in_chat_close}`;
}
