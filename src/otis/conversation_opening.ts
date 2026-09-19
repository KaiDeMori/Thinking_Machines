import type { Message_param } from "../anthropic/anthropic_types";
import { fill_template } from "./text_template";

// A topic label is written in the same casual, direct voice the person uses, so the tag is what keeps it from reading as the person's own words.
const conversation_opening_template = "<topic_label>\n\n{{topic_label}}\n\n</topic_label>";

const absent_conversation_label = "(no topic label yet)";

// The conversation's first message, rendered once when the conversation is created and static thereafter. It gives the conversation a home in the transcript and supplies the stored user message the assistant-voiced recall message must follow.
export function render_conversation_opening(): Message_param {
  return {
    role: "user",
    content: fill_template(conversation_opening_template, { topic_label: absent_conversation_label }),
  };
}
