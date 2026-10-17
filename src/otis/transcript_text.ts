import type { Message_param, Text_block_param, Tool_use_block_param } from "../anthropic/anthropic_types";
import { is_recall_message } from "./recall_message";

// Otis's text of the turn: the text blocks of every assistant message of the transcript, in order, joined and trimmed as extract_all_text joins and trims the text blocks of one response. A turn whose tool loop ran over several responses, or whose native fetch pairs were moved into custom fetch pairs, gives the text Otis wrote before a tool call as well as after it, and the move of a turn leaves its reply text as it was. A recall message is assistant-voiced and is excluded.
export function reply_text_of_transcript(messages: Message_param[]): string {
  return messages
    .filter((message) => message.role === "assistant" && !is_recall_message(message))
    .flatMap((message) =>
      typeof message.content === "string"
        ? [message.content]
        : message.content
            .filter((block): block is Text_block_param => block.type === "text")
            .map((block) => block.text),
    )
    .join("\n")
    .trim();
}

// The side table is keyed by the model's random tool_use_id, not a sequence, so this reconstructs the model's actual call order.
export function tool_use_ids_in_transcript_order(messages: Message_param[]): string[] {
  return messages.flatMap((message) => {
    if (typeof message.content === "string") return [];
    return message.content
      .filter((block): block is Tool_use_block_param => block.type === "tool_use")
      .map((block) => block.id);
  });
}
