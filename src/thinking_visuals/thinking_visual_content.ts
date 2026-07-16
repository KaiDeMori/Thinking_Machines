import { request_side_call } from "../anthropic/side_call";
import { auxiliary_model } from "../anthropic/anthropic_models";
import { read_active_topic } from "../storage/topic_store";
import type { Thinking_visual_context } from "./thinking_visual";
import salient_words_instruction from "./prompts/salient_words.md?raw";
import away_hints from "./prompts/away_hints.md?raw";

const max_salient_words = 7;
const salient_words_max_tokens = 256;

export function build_thinking_visual_context(): Thinking_visual_context {
  return {
    async request_salient_words() {
      const conversation_excerpt = await read_conversation_excerpt();
      if (!conversation_excerpt) return [];
      const reply_text = await request_side_call({
        model: auxiliary_model,
        instruction: salient_words_instruction,
        context: conversation_excerpt,
        max_tokens: salient_words_max_tokens,
      });
      return reply_text ? parse_salient_words(reply_text) : [];
    },
    async request_away_hint() {
      return static_away_hint();
    },
  };
}

async function read_conversation_excerpt(): Promise<string> {
  const active_topic = await read_active_topic();
  if (!active_topic) return "";
  const parts: string[] = [];
  for (const turn of active_topic.turns) {
    if (turn.user_prompt.trim()) parts.push(turn.user_prompt.trim());
    if (turn.otis_reply?.trim()) parts.push(turn.otis_reply.trim());
  }
  return parts.join("\n\n");
}

export function parse_salient_words(reply_text: string): string[] {
  return reply_text
    .split(/[\n,]+/)
    .map((entry) => entry.replace(/^[\s\-*\d.)]+/, "").trim())
    .filter((entry) => entry.length > 0)
    .slice(0, max_salient_words);
}

function static_away_hint(): string {
  const first_line = away_hints
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.length > 0 && !line.startsWith("#"));
  return first_line ?? "";
}
