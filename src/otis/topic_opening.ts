import type { Message_param } from "../anthropic/anthropic_types";
import { fill_template } from "./text_template";

// A topic label is written in the same casual, direct voice the person uses, so the tag is what
// keeps it from reading as the person's own words.
const topic_opening_template = "<topic_label>\n\n{{topic_label}}\n\n</topic_label>";

const absent_topic_label = "(no topic label yet)";

// The conversation's first message, rendered once when the topic is created and static thereafter
// (planning/message_decisions_overview.md § User message). It gives the topic a home in the
// transcript and supplies the stored user message the assistant-voiced standing note must follow.
export function render_topic_opening(): Message_param {
  return {
    role: "user",
    content: fill_template(topic_opening_template, { topic_label: absent_topic_label }),
  };
}
