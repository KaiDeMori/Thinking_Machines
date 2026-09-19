import { request_side_call } from "../anthropic/side_call";
import { auxiliary_model } from "../anthropic/anthropic_models";
import { reply_text_of_transcript } from "../otis/conversation_turn";
import { read_active_conversation } from "../storage/conversation_store";
import { read_current_user_id } from "../storage/user_store";
import { read_person_information } from "../storage/person_information_store";
import { read_notebook } from "../storage/notebook_store";
import type { Thinking_visual_context } from "./thinking_visual";
import salient_words_instruction from "./prompts/salient_words.md?raw";
import away_hints from "./prompts/away_hints.md?raw";
import soundscape_instruction from "./prompts/soundscape.md?raw";
import { soundscape_repertoire } from "../otis/soundscape_repertoire";

const max_salient_words = 7;
const salient_words_max_tokens = 256;
const soundscape_max_tokens = 200;
const listening_page_title = "Listening";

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
    async request_soundscape() {
      const context = await build_soundscape_context();
      if (!context) return static_soundscape_fallback();
      const reply_text = await request_side_call({
        model: auxiliary_model,
        instruction: soundscape_instruction,
        context,
        max_tokens: soundscape_max_tokens,
      });
      const trimmed = reply_text?.trim();
      return trimmed ? trimmed : static_soundscape_fallback();
    },
  };
}

async function build_soundscape_context(): Promise<string> {
  const [taste, conversation_excerpt] = await Promise.all([
    read_listener_taste(),
    read_conversation_excerpt(),
  ]);
  const sections = [
    labelled_section("Repertoire", soundscape_repertoire),
    labelled_section("Listener", taste),
    labelled_section("Conversation", conversation_excerpt),
  ].filter((section) => section.length > 0);
  return sections.join("\n\n");
}

function labelled_section(label: string, body: string): string {
  return body.trim() ? `${label}:\n${body.trim()}` : "";
}

async function read_conversation_excerpt(): Promise<string> {
  const active_conversation = await read_active_conversation();
  if (!active_conversation) return "";
  const parts: string[] = [];
  for (const turn of active_conversation.turns) {
    if (turn.user_prompt.trim()) parts.push(turn.user_prompt.trim());
    const reply_text = reply_text_of_transcript(turn.messages ?? []);
    if (reply_text) parts.push(reply_text);
  }
  return parts.join("\n\n");
}

export async function read_listener_taste(): Promise<string> {
  const user_id = read_current_user_id();
  if (!user_id) return "";
  const [person_information, notebook] = await Promise.all([
    read_person_information(user_id),
    read_notebook(user_id),
  ]);
  const notebook_taste = notebook
    ? (notebook.pages[listening_page_title] ?? Object.values(notebook.pages).join("\n\n"))
    : "";
  return [person_information ?? "", notebook_taste]
    .filter((part) => part.trim().length > 0)
    .join("\n\n");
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

function static_soundscape_fallback(): string {
  return "Something quiet to put on, wherever you're sitting.";
}
