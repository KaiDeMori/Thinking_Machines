import type { Text_block_param } from "../anthropic/anthropic_types";

// How far a conversation has come through the context window, as the context window block names it.
export type Context_window_mark = "half" | "most";

const context_window_tag = "context_window";

// Each mark with the share of the context window at which it lies, in rising order, so the furthest crossed mark is the one kept.
const context_window_mark_shares: readonly { mark: Context_window_mark; share_of_window: number }[] = [
  { mark: "half", share_of_window: 0.5 },
  { mark: "most", share_of_window: 0.8 },
];

/**
 * The mark the newest turn's request crossed, or null, from the request sizes of a conversation's turns, oldest first, and the context window of the model the next turn runs on. Pure, so a test can call it with sizes of its own.
 * A mark is crossed when the newest size is at or above its share of the window and no earlier size is, so each mark is given once per conversation, also when the sizes dip and rise again.
 * A turn without a size counts as below every mark, so a conversation whose turns carry no sizes gets its mark from the first sized turn that crosses one.
 * When one turn crosses both marks, only the further one is given: the nearer one no longer says how far the conversation has come.
 */
export function crossed_context_window_mark(
  request_tokens_of_turns: readonly (number | undefined)[],
  context_window_tokens: number,
): Context_window_mark | null {
  const newest_request_tokens = request_tokens_of_turns.at(-1);
  if (newest_request_tokens === undefined) return null;
  const earlier_request_tokens = request_tokens_of_turns.slice(0, -1);
  let crossed_mark: Context_window_mark | null = null;
  for (const { mark, share_of_window } of context_window_mark_shares) {
    const mark_tokens = context_window_tokens * share_of_window;
    const reached_earlier = earlier_request_tokens.some(
      (request_tokens) => request_tokens !== undefined && request_tokens >= mark_tokens,
    );
    if (newest_request_tokens >= mark_tokens && !reached_earlier) crossed_mark = mark;
  }
  return crossed_mark;
}

// The block that goes ahead of the message timestamp in the new user message; otis/chat_legend.md tells Otis what it holds.
export function render_context_window_block(mark: Context_window_mark): Text_block_param {
  return { type: "text", text: `<${context_window_tag}>${mark}</${context_window_tag}>` };
}
