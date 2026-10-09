const on_screen_open = "<on_screen>";
const on_screen_close = "</on_screen>";

const escaped_open = "`&lt;on_screen&gt;`";
const escaped_close = "`&lt;/on_screen&gt;`";
const code_quoted_open = "`" + on_screen_open + "`";
const code_quoted_close = "`" + on_screen_close + "`";

/**
 * Escapes any marker already present in text, so a literal <on_screen> tag can only ever appear as a real span boundary, never stray.
 * Code-quoted forms are escaped before bare forms, so escaping a bare marker never doubles up on backticks the text already carried.
 */
export function escape_on_screen_markers(text: string): string {
  return text
    .split(code_quoted_open).join(escaped_open)
    .split(code_quoted_close).join(escaped_close)
    .split(on_screen_open).join(escaped_open)
    .split(on_screen_close).join(escaped_close);
}

/**
 * Wraps content in the one reserved <on_screen> span.
 * Markers sit on their own lines so the boundary reads unambiguously and can't fuse onto neighbouring prose.
 * Content is escaped first, since it may already contain a marker.
 */
export function wrap_on_screen(content: string): string {
  return `${on_screen_open}\n${escape_on_screen_markers(content)}\n${on_screen_close}`;
}
