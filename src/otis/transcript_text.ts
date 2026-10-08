import type { Document_block_param, Message_param, Text_block_param, Tool_use_block_param } from "../anthropic/anthropic_types";
import { is_recall_message } from "./recall_message";

// Must join/trim exactly like extract_all_text so the recovered string matches what was stored. A recall message is excluded by construction, though the search never reaches it in practice: every stored turn holds the model's own closing message behind it.
export function reply_text_of_transcript(messages: Message_param[]): string {
  const closing_assistant_message = [...messages]
    .reverse()
    .find((message) => message.role === "assistant" && !is_recall_message(message));
  if (!closing_assistant_message) return "";
  const content = closing_assistant_message.content;
  if (typeof content === "string") return content.trim();
  return content
    .filter((block): block is Text_block_param => block.type === "text")
    .map((block) => block.text)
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

// The titles of the documents a turn's user message carries, in their order. The new user message is the turn's first user-role message; the tool results after it are user-role as well and carry no documents.
export function document_titles_of_transcript(messages: Message_param[]): string[] {
  const user_message = messages.find((message) => message.role === "user");
  if (!user_message || typeof user_message.content === "string") return [];
  return user_message.content
    .filter((block): block is Document_block_param => block.type === "document")
    .map((block) => block.title ?? "")
    .filter((title) => title !== "");
}
