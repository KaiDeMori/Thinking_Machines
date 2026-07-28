import type { Otis_reply_outcome } from "../anthropic/anthropic_client_seam";

export const thinking_visuals_debug_mode = true;

const debug_reply_delay_milliseconds = 30_000;
const debug_reply_text = "foo bar";

/** Additionally requires dev, so the mode can never activate outside a local development build regardless of the toggle's value. */
export function thinking_visuals_debug_mode_active(): boolean {
   return import.meta.env.DEV && thinking_visuals_debug_mode;
}

export async function resolve_thinking_visuals_debug_outcome(): Promise<Otis_reply_outcome> {
   await new Promise((resolve) => setTimeout(resolve, debug_reply_delay_milliseconds));
   return {
      status: "reply_ready",
      reply_text: debug_reply_text,
      entries: [],
      messages: [{ role: "assistant", content: debug_reply_text }],
      message_id: "thinking_visuals_debug_mode",
   };
}
