import type { Message_param, Text_block_param, Tool_use_block_param } from "../anthropic/anthropic_types";

// The text blocks of the turn's assistant messages, in order: what Otis wrote before a tool call as well as after it.
export function reply_text_of_transcript(messages: Message_param[]): string {
  return messages
    .filter((message) => message.role === "assistant")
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
