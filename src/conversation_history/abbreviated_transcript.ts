import { escape_shown_in_chat_markers } from "../otis/shown_in_chat";
import { reply_text_of_transcript } from "../otis/transcript_text";
import type { Stored_conversation } from "../storage/conversation_store";

const person_label = "Person";
const otis_label = "Otis";
const no_reply_placeholder = "(no reply)";
const no_turns_placeholder = "(no turns yet)";

// Every prompt whole and every reply cut to its head: enough to tell what a conversation was about at a fraction of its length. Markers are escaped because prompts and replies are foreign text to the reader.
export function render_abbreviated_transcript(conversation: Stored_conversation, reply_head_length: number): string {
  const turns = conversation.turns.filter((turn) => turn.user_prompt.trim().length > 0);
  if (turns.length === 0) return no_turns_placeholder;
  return turns
    .map((turn) => {
      const reply_text = reply_text_of_transcript(turn.messages ?? []);
      const reply_head = reply_text ? cut_to_head(reply_text, reply_head_length) : no_reply_placeholder;
      return [
        `${person_label}: ${escape_shown_in_chat_markers(turn.user_prompt.trim())}`,
        `${otis_label}: ${escape_shown_in_chat_markers(reply_head)}`,
      ].join("\n");
    })
    .join("\n\n");
}

export function cut_to_head(text: string, head_length: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= head_length) return trimmed;
  return trimmed.slice(0, head_length).trimEnd() + "…";
}
