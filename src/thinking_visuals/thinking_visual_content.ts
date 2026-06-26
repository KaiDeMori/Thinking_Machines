import { request_quick_haiku_text } from "../anthropic/quick_haiku_call";
import { read_active_topic } from "../storage/topic_store";
import type { Thinking_visual_context } from "./thinking_visual";
import salient_words_instruction from "./prompts/salient_words.md?raw";
import away_hints from "./prompts/away_hints.md?raw";

// The most words animated typography drifts at once — kept small so the scene stays uncluttered.
const max_salient_words = 7;

// The content a thinking visual draws on during its run phase, wired to the quick Haiku call. It is
// built once by the host and handed to each visual through the overlay; every provider reads the
// freshest state when called, asks Haiku where needed, and degrades gracefully — with no key or on
// any failure it yields empty or static content, so a visual never blocks or breaks (see
// planning/thinking_time.md). Away's invitation is static today; it personalizes via the quick Haiku
// call once the notebook and user_situation data lands (M4).
export function build_thinking_visual_context(): Thinking_visual_context {
  return {
    async request_salient_words() {
      const conversation_excerpt = await read_conversation_excerpt();
      if (!conversation_excerpt) return [];
      const reply_text = await request_quick_haiku_text(salient_words_instruction, conversation_excerpt);
      return reply_text ? parse_salient_words(reply_text) : [];
    },
    async request_away_hint() {
      return static_away_hint();
    },
  };
}

// Joins the conversation so far into one block for the salient-words call — each turn's prompt, and
// its reply once it exists. Read fresh at call time so the words reflect what the user just sent.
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

// Splits Haiku's plain list into clean words — one per line or comma-separated — stripping any list
// markers it added, dropping blanks, and capping the count so the scene stays calm. Lenient by
// design: the call is auxiliary, so a loosely-formatted reply still yields usable words.
export function parse_salient_words(reply_text: string): string[] {
  return reply_text
    .split(/[\n,]+/)
    .map((entry) => entry.replace(/^[\s\-*\d.)]+/, "").trim())
    .filter((entry) => entry.length > 0)
    .slice(0, max_salient_words);
}

// The first real line of the authored hints is the gentle away invitation shown today; the rest are
// seed material for the later Haiku personalization.
function static_away_hint(): string {
  const first_line = away_hints
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.length > 0 && !line.startsWith("#"));
  return first_line ?? "";
}
