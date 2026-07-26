const shown_in_chat_open = "<shown_in_chat>";
const shown_in_chat_close = "</shown_in_chat>";

const escaped_open = "`&lt;shown_in_chat&gt;`";
const escaped_close = "`&lt;/shown_in_chat&gt;`";
const code_quoted_open = "`" + shown_in_chat_open + "`";
const code_quoted_close = "`" + shown_in_chat_close + "`";

/**
 * Escapes any marker already present in text, so a literal <shown_in_chat> tag can only ever appear as a real span boundary, never stray.
 * Code-quoted forms are escaped before bare forms, so escaping a bare marker never doubles up on backticks the text already carried.
 */
export function escape_shown_in_chat_markers(text: string): string {
  return text
    .split(code_quoted_open).join(escaped_open)
    .split(code_quoted_close).join(escaped_close)
    .split(shown_in_chat_open).join(escaped_open)
    .split(shown_in_chat_close).join(escaped_close);
}

/**
 * Wraps content in the one reserved <shown_in_chat> span.
 * Markers sit on their own lines so the boundary reads unambiguously and can't fuse onto neighbouring prose.
 * Content is escaped first, since it may already contain a marker.
 */
export function wrap_shown_in_chat(content: string): string {
  return `${shown_in_chat_open}\n${escape_shown_in_chat_markers(content)}\n${shown_in_chat_close}`;
}
