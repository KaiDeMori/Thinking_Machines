import type { Message, Web_fetch_tool_result_block, Web_search_tool_result_block } from "./anthropic_types";

// Console-visible companion to record_model_usage's [usage] line — printed only when a response actually carries web tool results, so it stays silent on ordinary turns.
export function log_web_tool_hits(message: Message): void {
  const line = format_web_tool_line(message.content);
  if (line !== null) console.log(line);
}

export function format_web_tool_line(content: Message["content"]): string | null {
  const segments = [format_search_segment(content), format_fetch_segment(content)].filter(
    (segment): segment is string => segment !== null,
  );
  return segments.length === 0 ? null : `[web_tools] ${segments.join(" · ")}`;
}

function format_search_segment(content: Message["content"]): string | null {
  const blocks = content.filter(
    (block): block is Web_search_tool_result_block => block.type === "web_search_tool_result",
  );
  if (blocks.length === 0) return null;
  const parts = blocks.map((block) =>
    Array.isArray(block.content) ? `${block.content.length} hits` : `✗ ${block.content.error_code}`,
  );
  return `web_search: ${parts.join(", ")}`;
}

function format_fetch_segment(content: Message["content"]): string | null {
  const blocks = content.filter(
    (block): block is Web_fetch_tool_result_block => block.type === "web_fetch_tool_result",
  );
  if (blocks.length === 0) return null;
  const parts = blocks.map((block) => {
    if (block.content.type === "web_fetch_tool_result_error") return `✗ ${block.content.error_code}`;
    const { url, content: document } = block.content;
    return `"${document.title ?? url}" — ${url}`;
  });
  return `web_fetch: ${parts.join(", ")}`;
}
